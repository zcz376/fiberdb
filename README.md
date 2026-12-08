# fiberdb · 纤维成分与检测标准查询助手

用本地 CSV 当"简易数据库"的单页 Web 应用：查看 **纤维成分 ↔ 检测方法 ↔ 标准号** 的结构化对照表，支持条件筛选，并附带一个可对话的 AI 问答面板。

零第三方依赖：只用 Go 标准库（`net/http` + `encoding/csv` + `html/template`）。

## 运行

```bash
go run .                    # 或 go build -o fiberdb .
```

默认监听 `:8080`，数据从**当前工作目录下的 `data.csv`** 读取。

打开 `http://localhost:8080/` 进入**主界面**（数据概览与快捷入口）；点「打开对照表」或直接访问 `/query` 使用查询表。左上角语言按钮可在中英文之间切换，偏好保存在浏览器本地；也可使用 `?lang=en` / `?lang=zh` 指定界面语言。

## 数据格式

`data.csv`（UTF-8，6 列）：

```
id,纤维成分,检测方法,标准号,标准名称,备注
```

## 命令行参数 / 环境变量

| 参数 | 环境变量 | 说明 |
|---|---|---|
| `-addr` | — | 监听地址，默认 `:8080` |
| `-csv` | — | CSV 路径，默认 exe/当前目录下的 `data.csv` |
| `-ai-base` | `AI_BASE_URL` | OpenAI 兼容网关地址，默认 `http://127.0.0.1:7863/v1` |
| `-ai-key` | `AI_API_KEY` | 模型 API Key（不打进日志） |
| `-ai-model` | `AI_MODEL` | 模型 id |

未配置模型时页面照常可用，只是 AI 面板提示未启用。

## 接口

- `GET /` —— 主界面：数据概览、快捷入口与示例预览（打开软件后直接显示）
- `GET /query` —— 服务端渲染的查询页，筛选条件走 URL query（`?q=&fiber=&method=&std=&sort=&dir=`）
- `GET /api/rows` —— 同条件返回 JSON 行数据
- `POST /api/ask` —— 以 SSE 流式返回模型回答

## 目录

```
main.go            路由、筛选、排序、模板装配
ai.go              OpenAI 兼容网关客户端（SSE 流式）
templates/         页面模板（home.html 主界面 / index.html 查询页 / sidebar.html 共用导航）
static/            CSS / 原生 JS
data.csv           示例数据（5 组）
PLAN.md            设计决策与验证清单
plans/             迭代计划
```

## 免责说明

数据仅 5 组示例，用于验证数据模型与交互，**不可作为检测或合规依据**；引用标准请以标准原文为准。
