package main

import (
	"bufio"
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"
)

// aiConfig 是 OpenAI 兼容网关的配置。
type aiConfig struct {
	Base  string // 形如 http://127.0.0.1:7863/v1
	Key   string
	Model string
}

func (c aiConfig) ready() bool {
	return c.Base != "" && c.Key != "" && c.Model != ""
}

// chatMessage 对应 /chat/completions 的消息格式。
type chatMessage struct {
	Role    string `json:"role"`
	Content string `json:"content"`
}

// askFilter 是前端回传的当前筛选条件（字段名小写，便于 JS 直接构造）。
type askFilter struct {
	Q      string `json:"q"`
	Fiber  string `json:"fiber"`
	Method string `json:"method"`
	Std    string `json:"std"`
}

// askRequest 是 /api/ask 的入参。
type askRequest struct {
	Question string        `json:"question"`
	History  []chatMessage `json:"history"`
	Filter   askFilter     `json:"filter"`
}

const systemPreamble = `你是「纤维成分与检测标准」查询助手，服务对象是做纺织品检测的工程师。

回答规则（必须遵守）：
1. 只依据下面这张对照表回答；表里没有的信息，直接答「对照表中没有相关记录」，不要推测、不要用常识补全、不要编造标准号。
2. 引用数据时带上记录 ID 与标准号（如 F002 / GB/T 2910.11-2009）。
3. 用中文回答，简洁准确；多条结果用短列表，不要写大段铺垫。
4. 如果用户问的是通用知识而非表格内容，也要先说明「对照表中没有相关记录」，再仅提示可查询的范围。
5. 输出纯文本：列表用「- 」，不要使用 Markdown 标记（加粗、标题等），不要用表格。`

// buildMessages 组装发给模型的消息：后端拼 system（全表 + 规则 + 当前筛选），
// 再附上前端传来的多轮历史（只接受 user/assistant，逐条截断）。
func buildMessages(rows []Row, req askRequest) []chatMessage {
	var sb strings.Builder
	sb.WriteString(systemPreamble)
	sb.WriteString("\n\n对照表（共 ")
	sb.WriteString(fmt.Sprint(len(rows)))
	sb.WriteString(" 条）：\nID | 纤维成分 | 检测方法 | 标准号 | 标准名称 | 备注\n")
	for _, r := range rows {
		sb.WriteString(strings.Join([]string{r.ID, r.Fiber, r.Method, r.Std, r.StdName, r.Note}, " | "))
		sb.WriteString("\n")
	}
	sb.WriteString("\n当前页面筛选条件：")
	sb.WriteString(describeFilter(req.Filter))
	sb.WriteString("（用户可能正看着筛选后的表格，但表里给的是全部记录。）")

	msgs := []chatMessage{{Role: "system", Content: sb.String()}}
	history := req.History
	if len(history) > 6 {
		history = history[len(history)-6:]
	}
	for _, m := range history {
		if m.Role != "user" && m.Role != "assistant" {
			continue
		}
		content := strings.TrimSpace(m.Content)
		if content == "" {
			continue
		}
		msgs = append(msgs, chatMessage{Role: m.Role, Content: truncateRunes(content, 2000)})
	}
	q := strings.TrimSpace(req.Question)
	if q == "" {
		q = "请概括这张对照表的内容。"
	}
	msgs = append(msgs, chatMessage{Role: "user", Content: truncateRunes(q, 2000)})
	return msgs
}

func describeFilter(f askFilter) string {
	var parts []string
	if f.Fiber != "" {
		parts = append(parts, "纤维成分="+f.Fiber)
	}
	if f.Method != "" {
		parts = append(parts, "检测方法="+f.Method)
	}
	if f.Std != "" {
		parts = append(parts, "标准号含="+f.Std)
	}
	if f.Q != "" {
		parts = append(parts, "关键词="+f.Q)
	}
	if len(parts) == 0 {
		return "无"
	}
	return strings.Join(parts, "，")
}

func truncateRunes(s string, n int) string {
	r := []rune(s)
	if len(r) <= n {
		return s
	}
	return string(r[:n]) + "…"
}

// handleAsk 把用户问题转发给 OpenAI 兼容网关，并把增量文本以 SSE 逐个送回浏览器。
func handleAsk(cfg aiConfig, rows []Row) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			writeJSONError(w, http.StatusMethodNotAllowed, "只支持 POST")
			return
		}
		if !cfg.ready() {
			writeJSONError(w, http.StatusServiceUnavailable,
				"未配置模型：请设置 AI_BASE_URL / AI_API_KEY / AI_MODEL，或启动时传 -ai-base/-ai-key/-ai-model")
			return
		}
		var req askRequest
		if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 64<<10)).Decode(&req); err != nil {
			writeJSONError(w, http.StatusBadRequest, "请求体不是合法 JSON: "+err.Error())
			return
		}
		if strings.TrimSpace(req.Question) == "" {
			writeJSONError(w, http.StatusBadRequest, "问题不能为空")
			return
		}

		payload, err := json.Marshal(map[string]any{
			"model":       cfg.Model,
			"messages":    buildMessages(rows, req),
			"stream":      true,
			"temperature": 0.2,
		})
		if err != nil {
			writeJSONError(w, http.StatusInternalServerError, err.Error())
			return
		}

		ctx, cancel := context.WithTimeout(r.Context(), 60*time.Second)
		defer cancel()

		upReq, err := http.NewRequestWithContext(ctx, http.MethodPost,
			strings.TrimRight(cfg.Base, "/")+"/chat/completions", bytes.NewReader(payload))
		if err != nil {
			writeJSONError(w, http.StatusInternalServerError, "拼装请求失败: "+err.Error())
			return
		}
		upReq.Header.Set("Content-Type", "application/json")
		upReq.Header.Set("Authorization", "Bearer "+cfg.Key)

		resp, err := aiHTTPClient.Do(upReq)
		if err != nil {
			writeJSONError(w, http.StatusBadGateway, "无法连接模型服务: "+err.Error())
			return
		}
		defer resp.Body.Close()
		if resp.StatusCode != http.StatusOK {
			msg, _ := io.ReadAll(io.LimitReader(resp.Body, 2048))
			writeJSONError(w, http.StatusBadGateway,
				fmt.Sprintf("模型服务返回 %d: %s", resp.StatusCode, strings.TrimSpace(string(msg))))
			return
		}

		h := w.Header()
		h.Set("Content-Type", "text/event-stream; charset=utf-8")
		h.Set("Cache-Control", "no-cache")
		h.Set("X-Accel-Buffering", "no")
		w.WriteHeader(http.StatusOK)
		flusher, _ := w.(http.Flusher)

		scan := bufio.NewScanner(resp.Body)
		scan.Buffer(make([]byte, 0, 64<<10), 1<<20)
		for scan.Scan() {
			line := strings.TrimSpace(scan.Text())
			if !strings.HasPrefix(line, "data:") {
				continue
			}
			data := strings.TrimSpace(strings.TrimPrefix(line, "data:"))
			if data == "" {
				continue
			}
			if data == "[DONE]" {
				break
			}
			var chunk struct {
				Choices []struct {
					Delta struct {
						Content string `json:"content"`
					} `json:"delta"`
				} `json:"choices"`
			}
			if err := json.Unmarshal([]byte(data), &chunk); err != nil || len(chunk.Choices) == 0 {
				continue
			}
			if text := chunk.Choices[0].Delta.Content; text != "" {
				if !writeSSE(w, flusher, map[string]string{"t": text}) {
					return
				}
			}
		}
		if err := scan.Err(); err != nil && ctx.Err() == nil {
			writeSSE(w, flusher, map[string]string{"error": "读取模型输出失败: " + err.Error()})
			return
		}
		fmt.Fprint(w, "data: [DONE]\n\n")
		if flusher != nil {
			flusher.Flush()
		}
	}
}

// aiHTTPClient 不设全局 Timeout，超时由请求 context 控制（流式响应需要长连接）。
var aiHTTPClient = &http.Client{}

// writeSSE 输出一帧 data: {...} 并 flush；返回 false 表示浏览器已断开。
func writeSSE(w http.ResponseWriter, flusher http.Flusher, v any) bool {
	b, err := json.Marshal(v)
	if err != nil {
		return false
	}
	if _, err := fmt.Fprintf(w, "data: %s\n\n", b); err != nil {
		return false
	}
	if flusher != nil {
		flusher.Flush()
	}
	return true
}

func writeJSONError(w http.ResponseWriter, status int, msg string) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(map[string]string{"error": msg})
}
