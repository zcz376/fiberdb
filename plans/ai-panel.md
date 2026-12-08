# 右侧 AI 问答面板（原型）

## Context

现有 Go 单页应用（`main.go` 248 行 + `templates/index.html` + `static/style.css`，数据 `data.csv` 5 条）。需求：右侧固定加一块 AI 问答区，用户可就对照表提问。

已确认决策：

| 决策点 | 选择 |
|---|---|
| 模型接入 | 复用本机 wb2api 网关 `http://127.0.0.1:7863/v1`（OpenAI 兼容，已实测通），可用 flag/env 覆盖 |
| 上下文 | 全表 5 条整体给模型；要求"只用表内数据回答，没有就说没有"，附当前筛选条件 |
| 输出 | 流式（服务端转发 SSE，前端逐字追加，可中断） |
| 布局 | ≥1200px 右侧固定 380px 双栏；窄屏堆到表格下方 |

环境事实：`AI_API_KEY` 在 shell 中可用，模型 id 形如 `cn:deepseek-v4.1-flash`、`cn:fast-model`。项目零第三方依赖，继续只用标准库。

## Approach

`/api/ask`（POST JSON）→ 服务端拼 prompt → 调 `<base>/chat/completions`（`stream:true`）→ 把每个 `delta.content` 转成一行 `data: {"t":"…"}` 发给浏览器 → 以 `data: [DONE]` 结束。

- grounding：system 里放全表（`ID | 纤维成分 | 检测方法 | 标准号 | 标准名称 | 备注`）+ 当前筛选条件 + 铁律「只能依据上表；表中没有的信息回答"对照表中没有相关记录"，不要臆测」。
- 多轮：前端保存消息数组，每次连同最近 6 轮一起发；服务端只信后端拼的 system，历史只接受 `role` 为 user/assistant 的文本，长度截断。
- 未配置 key：`/api/ask` 返回 503 + 明确文案，前端就地显示，不弹窗。
- 上游报错：SSE 里发 `data: {"error":"…"}`，前端渲染成红色提示。
- 超时 60s；浏览器断开时用 `r.Context()` 取消上游请求（`http.Client.Do(req.WithContext(...))`）。
- SSE 头：`Content-Type: text/event-stream`、`Cache-Control: no-cache`、`X-Accel-Buffering: no`，每帧后 `Flusher.Flush()`。

## 文件

- `ai.go`（新）：`aiConfig`、`buildMessages`、`handleAsk`、SSE 解析
- `main.go`：注册 `/api/ask`、新增 flags `-ai-base` `-ai-key` `-ai-model`（env 兜底 `AI_BASE_URL`/`AI_API_KEY`/`AI_MODEL`），启动日志打印模型与 base（key 打码）
- `templates/index.html`：`<main>` 改为 grid 两栏，左列包住现有内容，右列 `<aside class="ai">` 面板
- `static/style.css`：双栏 grid、面板、气泡、composer、移动端堆叠

## Reuse

- `loadCSV` / `Row`（`main.go:38-105`）直接用作 prompt 数据源，无需新解析
- `pageData` 与 `handler` 的写法沿用；`/api/ask` 单独 `http.HandlerFunc`，不经过 `html/template`
- 已有 CSS 变量（`--card/--line/--accent/--radius`）复用于面板配色

## Steps

- [x] 1. `ai.go`：配置结构 + `buildMessages`（system 拼全表 + 规则 + 当前筛选；history 白名单过滤 + 截断）
- [x] 2. `ai.go`：`handleAsk` —— 校验入参、调上游、解析 `data: {choices[0].delta.content}`、转发 SSE、错误帧、60s 超时
- [x] 3. `main.go`：flags/env、路由 `/api/ask`、启动日志（key 打码）
- [x] 4. `index.html`：两栏结构 + 面板（标题/提示/消息区/输入框/发送按钮/清空），左侧内容原样包进 `.workspace`
- [x] 5. JS：发送 fetch + `ReadableStream` 逐帧解析、气泡渲染、流式中禁用输入、Esc/再点取消、错误渲染
- [x] 6. `style.css`：grid、面板高度与滚动、用户/AI 气泡、打字光标、窄屏 `<1200px` 堆叠
- [x] 7. 重启并验证（含上游断掉、无 key 两条失败路径）

## Verification

```bash
GO=~/scoop/apps/go/current/bin/go.exe
$GO vet ./... && go run .
# 流式（应看到多帧 data: {"t":...}）
curl -sN -X POST localhost:8080/api/ask -H 'Content-Type: application/json' \
  -d '{"question":"涤纶和棉混纺用什么方法测？依据哪条标准？"}' | head -20
# 表外问题（应答"对照表中没有…"而不是编造）
curl -sN -X POST localhost:8080/api/ask -d '{"question":"亚麻怎么检测？"}'
# 空问题 → 400；错误 key → data: {"error":...}
curl -s -X POST localhost:8080/api/ask -d '{}'
```

浏览器：筛选到「棉」后提问"这三种成分分别怎么测"，确认回答只涉及 3 条；流式逐字出现；发送中按钮变"停止"；回车发送、清空后上下文重置；<1200px 宽度面板落到表格下方且可滚动。
