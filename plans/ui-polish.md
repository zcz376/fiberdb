# UI 与交互重做（plans/ui-polish.md）

## Context

现状：`main.go` + `ai.go` + `templates/index.html` + `static/style.css`，零依赖单页，5 条 CSV 数据。功能已齐（筛选、排序、AI 问答），但 UI/交互是"能跑就行"的水平，具体难受点（读代码得出）：

1. **任何筛选变化都整页刷新**（`index.html:266-269` `form.submit()`）：滚动位置跳回顶部、表格闪一下、**右侧 AI 对话直接清空**（历史只存在 JS 变量里）。这是最难受的一条。
2. 文本框必须按回车/点「筛选」才生效，没有即时反馈；下拉一改就跳页。
3. 结果里**没有关键词高亮**，看不出为什么命中。
4. 表格被塞进 `max-height: 66vh` 的内层滚动容器（`style.css:113-121`），5 行数据也要内部滚动；`标准名称`/`备注` 靠 `min-width` 硬撑，窄屏只能横向滚。
5. 排序是纯客户端临时状态（`index.html:274-303`），刷新即丢、不可分享；无初始指示、三态不完整。
6. 长文本被截断却**没有任何查看全文的途径**（`标准名称`、`备注`、多个标准号连成一串）。
7. 标准号 `GB/T 2910.11-2009；FZ/T 01057.3-2007；…` 挤在一格里，系列号/分部号/年份没有层次；`纤维成分` 只是纯文本，看不出配比。
8. AI 面板：回答是纯文本（`bubble.textContent`），列表/编号不渲染；输入框发送中直接 `disabled`（`index.html:95-101`）；不能复制、不能重试；空态只有一句硬编码问候；窄屏（`<1200px`）整块掉到页面最底部，要滚很久才够得着；对话不持久化。
9. 视觉上是"暖米色 + 青色 + 圆角卡片"的通用模板观感（`style.css:1-10`），没有呼应"纺织品检测标准"这个题材；无深色模式；焦点态用 `outline: 2px` 浅色几乎看不见。
10. 快捷键、复制反馈、加载态、空态引导基本没有。

目标：在不引入任何第三方依赖、不加构建步骤的前提下，把交互改成"即时、不跳页、可分享、可恢复"，视觉上给出明确的题材身份（检测标准索引表 / 实验室报告）。

已定方向（用户明确说"按你的想法来，不要问我"）：**不再整页刷新**、**表格即主角**、**深色模式**、**AI 面板可折叠且对话持久化**。

## Approach

### 1. 交互骨架：改成"取 JSON + 前端渲染"，彻底干掉整页刷新

- 新增 `GET /api/rows?q=&fiber=&method=&std=&sort=&dir=`，复用现有 `parseQuery` / `filterRows`（`main.go:159-227`）作为**唯一筛选实现**，返回 `{rows, total, hit, fiberOpts, methodOpts, stdFamilies, q}`。
- 前端：任何输入变化 → 200ms 防抖（select 立即）→ `fetch('/api/rows?...')` → 就地重绘 `<tbody>` → `history.replaceState` 写回 URL。滚动位置、焦点、AI 对话全部保留。
- **渐进增强**：首屏仍由 `handler` 服务端渲染完整表格（无 JS / 直接粘贴链接都能用），JS 启动后接管。`<noscript>` 下筛选栏退化为普通 GET 表单（现状已支持，保留）。
- 排序：改到服务端（`sort`/`dir` 参数，Go 里用 `collator` 等价的 `strings.Compare` + 数字感知比较；ID/标准号需要 numeric-aware，用 `sort.Slice` + 自写 `compareSmart`），URL 可分享，刷新保留。理由：排序和筛选同源，前端不再需要维护两套比较逻辑。
- 失败回退：fetch 失败时保留当前表格并在结果条显示"刷新失败，点击重试"，不清空。

### 2. 表格：可读性优先

- 去掉内层滚动容器：表格随页面滚动，`thead th` 用 `position: sticky; top: <toolbar高度>` 贴顶；`ID` 列 sticky left（横向滚动时保留锚点）。
- **配比条**（本设计的记忆点）：把 `涤纶65%/棉35%` 解析成 `[{name:"涤纶",pct:65},{name:"棉",pct:35}]`，渲染成一行 6px 高的分段条 + `涤纶 65 · 棉 35`；无百分比时只显示名称。分段用靛蓝不同明度，不用彩虹色。
- **标准号拆行**：按 `；`/`;` 拆成多枚 chip，每枚内部把 `GB/T 2910.11-2009` 分成 `<span class="org">GB/T</span> <span class="series">2910</span>.<span class="part">11</span>-<span class="year">2009</span>`，分部号加重——工程师扫的是分部号。点击 chip = 复制整串 + toast「已复制 GB/T 2910.11-2009」。
- **命中高亮**：`q`/`std`/`fiber`/`method` 在单元格里用 `<mark>` 包住（JS 用 `createTextNode` + `createElement('mark')` 拼装，**绝不用 innerHTML 拼数据**）。
- **行详情抽屉**：点整行（或行尾 ⌕）右侧滑出详情：全部字段全文、每个标准号可复制、「用此成分筛选」按钮。解决长文本截断无处可看的问题。`Esc` 关闭，焦点回到触发行。
- 窄屏（`<760px`）：表格切换为**卡片列表**（每条记录一张卡：ID + 配比条 + 方法 + 标准号 chips），不再横向滚动。
- 结果条：`aria-live="polite"`，显示「命中 3 / 共 5 条」，每个筛选条件一枚可单独移除的 chip（×），末尾「清除全部」。

### 3. 筛选栏

- 4 个条件排成一行工具条，吸顶；每个控件带标签，宽度按内容分配。
- 下拉选项带命中计数（`棉 (3)`）：服务端把 `atomicFibers`（`main.go:229-268`）升级为 `[]Option{Name, Count}`，`methodOptions` 同理。
- 新增**标准族**快捷 facet：按标准号前缀聚合（`GB/T 2910` ×4、`FZ/T 01057` ×1、`GB/T 29862` ×1），渲染成一排可点 chip，点一下等于填 `std=2910`。
- 键盘：`/` 或 `Ctrl/Cmd+K` 聚焦关键词框；`Esc` 在筛选栏内 = 清除全部；输入框 `Ctrl+Enter` 立即查询（防抖之外给个确定动作）。
- 「筛选」提交按钮去掉（已即时），改为右侧的「清除全部」+ 刷新状态指示（细进度条，仅在请求进行中显示）。

### 4. AI 面板

- **可折叠**：面板右上角折叠按钮，状态存 `localStorage`；折叠后表格占满宽度，右侧只留一条竖向标签。理由：6 列宽表被 380px 面板挤压是当前布局的主要痛点。
- **对话持久化**：`localStorage`（key `fiberdb.chat.v1`）存 messages + history，刷新/筛选/误关页面都能恢复；「清空」按钮才清。
- **轻量 Markdown 渲染**：`- ` 列表、`**加粗**`、`` `代码` ``、段落换行；渲染仍走 DOM API（不引库、不用 innerHTML 拼模型输出）。
- **引用可点**：回答里的 `F002` 与 `GB/T 2910.11-2009` 自动变成可点 chip —— 点 ID 滚动到该行并闪烁高亮；点标准号 = 填入 `std` 筛选。
- 输入框**自动增高**（1→6 行）；流式期间**不禁用输入**，发送键变「停止」（`AbortController` 已有，保留）；`Esc` 停止生成。
- 每条 AI 消息悬停显示「复制」「重试」（重试 = 丢弃该条回答、重发上一问）。
- 空态：3 个真实示例问题 chip（由数据生成，如「涤棉混纺用什么方法」「哪些记录属于 GB/T 2910 系列」「丝毛混纺的 d 值」），点一下直接发。
- 生成中显示已耗时秒数（超过 20s 提示"模型较慢，可点停止"）。
- 面板顶部一行说明当前依据：「依据全部 5 条记录 + 当前筛选条件」，筛选变化时同步更新（诚实反映 `buildMessages` 的实际行为，`ai.go:107-166`）。
- 窄屏：AI 面板改为右下角悬浮按钮 → 底部抽屉（`max-height: 80vh`），不再掉到页面底部。
- 后端不动逻辑，仅在 `/api/ask` 保持现状（`ai.go` 无需改）；若要加"仅用筛选结果"开关再单独立项。

### 5. 视觉身份：检测标准索引表

不用暖米色 + 圆角卡片那一套。取向：**实验室报告纸**——冷中性纸白、细横线、靛蓝染料色作唯一强调色、宋体做标题与标准名（GB 标准文本就是宋体排版，题材贴合）。

Token（`static/style.css` `:root`，深色用 `@media (prefers-color-scheme: dark)` 覆盖同名变量）：

| token | light | dark | 用途 |
|---|---|---|---|
| `--paper` | `#EEF0EF` | `#14171A` | 页面底 |
| `--sheet` | `#FFFFFF` | `#1B1F23` | 表格/抽屉/面板 |
| `--ink` | `#14181B` | `#E8EBEC` | 正文 |
| `--ink-2` | `#5B6469` | `#9AA3A8` | 次要文字 |
| `--rule` | `#D9DEDC` | `#2C3338` | 发丝线 |
| `--dye` | `#1F3F8F` | `#8FB0FF` | 强调（标准号、主按钮、链接） |
| `--dye-wash` | `#E8EDFA` | `#1E2A44` | 选中/悬停底 |
| `--mark` | `#FFE08A` | `#6B5510` | 命中高亮底 |
| `--danger` | `#B3261E` | `#F2B8B5` | 错误 |

- 字体：标题/标准名称 `"Songti SC","Noto Serif CJK SC","Source Han Serif SC",SimSun,serif`；正文 `"PingFang SC","Microsoft YaHei UI","Noto Sans SC",system-ui,sans-serif`；ID/标准号/数字 `ui-monospace,"Cascadia Mono",Consolas,monospace` + `font-variant-numeric: tabular-nums`。
- 结构线用 1px 实线 + 表头浅底，不用投影、不用渐变；圆角只在 chip/按钮上（6px），表格/抽屉直角。
- 焦点态统一 `:focus-visible { outline: 2px solid var(--dye); outline-offset: 2px }`；`prefers-reduced-motion` 关闭过渡。
- 动效只保留三处：行点击展开抽屉、筛选结果更新时结果条数字淡入、复制 toast。删掉 hover 卡片上浮之类的装饰动效。

## 文件

- `main.go`（改）：新增 `GET /api/rows` handler + `jsonRows` 视图模型；`Option{Name,Count}`；`stdFamilies`；`sortRows(rows, sort, dir)`；`pageData` 增加 `Sort/Dir/Families/Options` 字段；`handler` 继续服务端渲染首屏
- `templates/index.html`（重写）：工具条 + facet + 表格骨架 + 详情抽屉 + AI 面板（可折叠）；移除内联大段 JS，改为 `<script src="/static/app.js" defer>`；`<noscript>` 提示
- `static/app.js`（新）：取数/防抖/渲染/高亮/排序状态/抽屉/toast/快捷键/AI 面板逻辑 + localStorage 持久化
- `static/style.css`（重写）：token + 深色 + 新布局 + 卡片列表 + 抽屉 + 面板
- `ai.go`：**不改**（SSE 协议不变，前端只换渲染层）

## Reuse

- 筛选唯一实现继续用 `parseQuery`（`main.go:159-172`）、`filterRows`（`main.go:199-227`）、`containsFold`（`main.go:194-197`）
- 下拉选项沿用 `atomicFibers`（`main.go:229-268`）与 `methodOptions`（`main.go:270-288`），只把返回类型从 `[]string` 升级为 `[]Option`
- 首屏渲染沿用 `handler` + `pageData`（`main.go:290-317`）与 `go:embed templates static`（`main.go:20-21`）
- AI 流式协议沿用 `handleAsk`（`ai.go:186-289`）的 `data: {"t":…}` / `data: {"error":…}` / `data: [DONE]`，前端解析循环（现 `index.html:169-208`）整体搬到 `app.js`
- CSS 变量机制沿用现有 `:root` 写法，只是换值并加 dark 覆盖

## Steps

- [x] 1. `main.go`：`Option{Name,Count}`、`stdFamilies`、`sortRows`、`/api/rows`（JSON，含 rows/total/hit/opts/families/q/sort/dir）、`pageData` 扩字段；`go vet` 通过
- [x] 2. `templates/index.html` 重写：工具条（4 控件 + 清除全部）、facet 行、结果条（可移除 chips）、表格骨架（thead 带 `data-sort`）、详情抽屉、AI 面板（折叠按钮、上下文说明、示例问题、消息区、自动增高输入框、复制/重试按钮）
- [x] 3. `static/app.js`：fetch + 200ms 防抖 + `replaceState`；`renderRows`（配比条、标准号 chips、`<mark>` 高亮、空态）；排序点击三态；facet/option 点击填条件；行详情抽屉；toast；快捷键（`/`、`Ctrl+K`、`Esc`）；AI 面板（持久化、轻量 MD、引用 chip、复制/重试、停止、耗时、折叠、移动端抽屉）
- [x] 4. `static/style.css` 重写：token（light/dark）、工具条吸顶、表格 sticky 表头 + sticky 首列、chip/配比条/标准号分层、抽屉、面板折叠态、`<760px` 卡片列表、focus-visible、reduced-motion
- [x] 5. 无 JS 回退自查：禁用 JS 后表单仍可 GET 筛选并服务端出表
- [x] 6. 跑通并逐项验证（见下）

## Verification

```bash
GO=~/scoop/apps/go/current/bin/go.exe
cd "D:/2/纤维成分与检测标准"
$GO vet ./... && $GO run .            # 启动日志仍显示 data.csv / 5 条

# JSON 接口（筛选与页面一致）
curl -s 'localhost:8080/api/rows' | head -c 400
curl -s 'localhost:8080/api/rows?fiber=%E6%A3%89' | grep -o '"id":"[^"]*"'   # F001 F002 F005
curl -s 'localhost:8080/api/rows?std=2910' | grep -o '"id":"[^"]*"'        # F002 F003 F004 F005
curl -s 'localhost:8080/api/rows?q=%E7%BE%8A%E6%AF%9B&method=%E6%AC%A1%E6%B0%AF%E9%85%B8%E7%9B%90' | grep -o '"id":"[^"]*"'  # F003
curl -s 'localhost:8080/api/rows?fiber=%E4%B8%8D%E5%AD%98%E5%9C%A8'         # rows 为空数组
curl -s 'localhost:8080/api/rows?sort=std&dir=desc' | grep -o '"id":"[^"]*"' # 排序生效
# 首屏 SSR 未破坏
curl -s 'localhost:8080/?fiber=%E6%A3%89' | grep -c '<tr>'
# AI 协议未变
curl -sN -X POST localhost:8080/api/ask -H 'Content-Type: application/json' \
  -d '{"question":"涤棉混纺用什么方法？依据哪条标准？"}' | head -5
```

浏览器人工检查清单：

- 输入关键词 → 表格就地更新，**页面不跳转、滚动位置不变、AI 对话仍在**；URL 同步变化，刷新后结果一致
- 命中词有 `<mark>` 高亮；标准号 chip 点击复制并出 toast；配比条比例正确
- 点行开详情抽屉，`Esc` 关闭，焦点回到该行
- 排序三态（升/降/无）+ URL 带 `sort/dir`，刷新保留
- AI：折叠/展开状态与对话刷新后仍在；流式中可继续打字、点「停止」；回答里的 `F002`/标准号可点；复制、重试可用；上游断开时显示可读错误
- 深色模式（系统切换）对比度正常；`<760px` 走卡片列表且 AI 变底部抽屉
- 仅键盘可完成：Tab 顺序合理，焦点环可见，`/` 聚焦搜索，`Esc` 逐级关闭
- 无 JS（DevTools 禁用）仍能筛选出表
