# 纤维成分与检测标准查询助手（Go 原型）

## Context

目标：用本地 CSV 当"简易数据库"，Go 起一个单页 Web UI，查看纤维成分 ↔ 检测方法 ↔ 标准号的结构化对照表，并支持条件筛选。定位是原型（5 组数据），刻意不做持久层、不做增删改。

已确认决策：

| 决策点 | 选择 |
|---|---|
| 渲染 | 服务端 `html/template` + 少量原生 JS（改表单自动提交、表头排序） |
| 筛选执行位置 | 后端，条件走 URL query（`?q=&fiber=&method=&std=`），页面可分享/刷新保持 |
| CSV 结构 | 保持现有 6 列：`id,纤维成分,检测方法,标准号,标准名称,备注` |
| 数据加载 | 读 **exe 同目录的 `data.csv`** |

环境：Go 1.27.4 在 `C:\Users\Kano\scoop\apps\go\current\bin\go.exe`（未进 PATH）；当前目录只有 `fiber_standards.csv`（UTF-8 **带 BOM**）。无任何既有代码可复用。

## Approach

单二进制、零第三方依赖：`net/http` + `encoding/csv` + `html/template` + `embed`。

数据加载顺序（兼顾"exe 同目录"与 `go run .` 时 exe 在临时目录的情况）：

1. `-csv` 参数（显式指定）
2. `<exeDir>/data.csv`
3. `<cwd>/data.csv`

启动日志打印最终使用的路径和条数；三个都找不到则直接报错退出（不静默起空表）。

筛选设计（5 条数据，全部是大小写无关的子串匹配，多条件 AND）：

- `q` —— 全字段关键词
- `fiber` —— 匹配 `纤维成分` 列。下拉选项由"原子纤维名"生成（把 `涤纶65%/棉35%` 按 `/`、`、` 切开并去掉数字/%），所以选「棉」能命中 F001/F002/F005
- `method` —— 匹配 `检测方法` 列，下拉 = 去重后的方法原文
- `std` —— 匹配 `标准号` 列（输入 `2910` 即命中整族）
- 空值表示不过滤；页面显示 `命中 N / 共 M 条`，无结果时给空态 + 「清除筛选」链接

BOM 处理：读第一行前 `strings.TrimPrefix(line, "\uFEFF")`，或对 header 首格做 Trim。按表头名建列索引（不硬编码列序），缺列时报错。

## 文件规划

```
D:/2/纤维成分与检测标准/
├── go.mod                 module fiberdb，go 1.27
├── main.go                server / CSV 加载 / 筛选 / 视图模型
├── data.csv               由 fiber_standards.csv 改名（内容不变，含 BOM）
├── templates/index.html   go:embed
├── static/style.css       go:embed
└── PLAN.md
```

保留 `fiber_standards.csv` 还是改名？→ **`git mv`/`mv` 为 `data.csv` 单一数据源**，避免两份数据漂移。

## 关键实现点

`main.go` 骨架：

```go
//go:embed templates static
var assets embed.FS

type Row struct{ ID, Fiber, Method, Std, StdName, Note string }

func loadCSV(path string) ([]Row, error)      // BOM 清理 + 表头映射 + 字段数校验
func resolveCSV(flagPath string) (string, error) // flag → exeDir → cwd
func atomicFibers(rows []Row) []string        // 拆分、去数字/百分号、去重、排序
func filterRows(rows []Row, q Query) []Row    // 四条件 AND，strings.Contains(strings.ToLower)
func containsFold(s, sub string) bool
func handler(w http.ResponseWriter, r *http.Request) // 解析 query → 过滤 → 渲染
func main()                                   // flags: -addr :8080, -csv ""
```

- 模板数据：`{Rows, Q, Total, FiberOpts, MethodOpts}`；表格列固定 6 列，`备注` 换行处用 `white-space: pre-wrap`。
- 表单：`method="get"`，`oninput`/`onchange` 后 `form.submit()`（几百毫秒 debounce 可省，原型无需）；无 JS 时按回车也能工作。
- 表头排序：点击 `<th>` 用 JS 就地排序当前已渲染行（ID 按数字、其余按 `localeCompare('zh')`），纯客户端，不改 URL。
- 样式：单列居中、最大宽 1100px、表头 sticky、斑马纹、标准号用等宽字体；不引 CSS 框架。
- 中文响应头：`Content-Type: text/html; charset=utf-8`。

## Steps

- [x] 1. `mv fiber_standards.csv data.csv`；`go mod init fiberdb`
- [x] 2. `main.go`：`Row` 结构、`resolveCSV`、`loadCSV`（BOM + 表头索引 + 校验），启动打印路径/条数
- [x] 3. `Query` 解析 + `filterRows`（四条件 AND）+ `atomicFibers` 下拉选项
- [x] 4. `handler` 渲染 `templates/index.html`，`embed` 挂 `static/`
- [x] 5. `index.html` + `style.css`：筛选栏（两个 select + 两个 input + 重置）、结果计数、表格、空态
- [x] 6. 少量 JS：表单自动提交、表头排序
- [x] 7. 用 `~/scoop/apps/go/current/bin/go.exe` 跑通并验证

## Verification

```bash
GO=~/scoop/apps/go/current/bin/go.exe
cd "D:/2/纤维成分与检测标准"
$GO vet ./... && $GO run .            # 日志应显示 data.csv 与 5 条
# 另开终端：
curl -s 'localhost:8080/' | grep -c '<tr>'                     # 5 行数据
curl -s 'localhost:8080/?fiber=棉' | grep -c '<tr>'            # F001 F002 F005
curl -s 'localhost:8080/?std=2910' | grep -c '<tr>'            # F002 F003 F004 F005
curl -s 'localhost:8080/?q=羊毛&method=次氯酸盐' | grep -c '<tr>' # 仅 F003
curl -s 'localhost:8080/?fiber=不存在' | grep -o '无匹配'       # 空态
# 单二进制 + 外部数据：
$GO build -o /tmp/fd/fd.exe . && cp data.csv /tmp/fd/ && (cd / && /tmp/fd/fd.exe -addr :8081)
```

浏览器人工检查：中文不乱码（BOM 已处理）、下拉只有原子纤维名/方法去重值、筛选后 URL 可分享、清除筛选回到 5 条、窄屏下表格可横向滚动。
