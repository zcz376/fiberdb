package main

import (
	"embed"
	"encoding/csv"
	"encoding/json"
	"flag"
	"fmt"
	"html/template"
	"io"
	"io/fs"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"unicode"
)

//go:embed templates static
var assets embed.FS

// Row 对应 data.csv 的一行。
type Row struct {
	ID      string
	Fiber   string
	Method  string
	Std     string
	StdName string
	Note    string
}

// 表头必须包含的列（全部小写，便于大小写无关匹配）。
var wantCols = []string{"id", "纤维成分", "检测方法", "标准号", "标准名称", "备注"}

// resolveCSV 决定读哪个 CSV：-csv 参数 → exe 同目录 → 当前目录。
func resolveCSV(flagPath string) (string, error) {
	if flagPath != "" {
		return flagPath, nil
	}
	var candidates []string
	if exe, err := os.Executable(); err == nil {
		candidates = append(candidates, filepath.Join(filepath.Dir(exe), "data.csv"))
	}
	if cwd, err := os.Getwd(); err == nil {
		candidates = append(candidates, filepath.Join(cwd, "data.csv"))
	}
	for _, p := range candidates {
		if st, err := os.Stat(p); err == nil && !st.IsDir() {
			return p, nil
		}
	}
	return "", fmt.Errorf("找不到 data.csv（已尝试: %s）", strings.Join(candidates, ", "))
}

// loadCSV 读取并校验 CSV：去 BOM、按表头名取列、检查字段数。
func loadCSV(path string) ([]Row, error) {
	f, err := os.Open(path)
	if err != nil {
		return nil, err
	}
	defer f.Close()

	r := csv.NewReader(f)
	r.FieldsPerRecord = -1

	header, err := r.Read()
	if err != nil {
		return nil, fmt.Errorf("读取表头失败: %w", err)
	}
	col := make(map[string]int, len(header))
	for i, h := range header {
		h = strings.TrimPrefix(strings.TrimSpace(h), "\uFEFF")
		col[strings.ToLower(h)] = i
	}
	for _, w := range wantCols {
		if _, ok := col[w]; !ok {
			return nil, fmt.Errorf("缺少列 %q（实际表头: %s）", w, strings.Join(header, ","))
		}
	}

	var rows []Row
	for {
		rec, err := r.Read()
		if err == io.EOF {
			break
		}
		if err != nil {
			return nil, err
		}
		if len(rec) != len(header) {
			return nil, fmt.Errorf("第 %d 条记录字段数 %d，应为 %d", len(rows)+2, len(rec), len(header))
		}
		rows = append(rows, Row{
			ID:      strings.TrimSpace(rec[col["id"]]),
			Fiber:   strings.TrimSpace(rec[col["纤维成分"]]),
			Method:  strings.TrimSpace(rec[col["检测方法"]]),
			Std:     strings.TrimSpace(rec[col["标准号"]]),
			StdName: strings.TrimSpace(rec[col["标准名称"]]),
			Note:    strings.TrimSpace(rec[col["备注"]]),
		})
	}
	if len(rows) == 0 {
		return nil, fmt.Errorf("%s 里没有数据行", path)
	}
	return rows, nil
}

// ---------- 视图模型（服务端与 JSON 接口共用，前端不再自己解析） ----------

// fiberPart 是成分里的一个原子纤维及其比例。
type fiberPart struct {
	Name   string `json:"name"`
	Pct    int    `json:"pct"`
	HasPct bool   `json:"hasPct"`
}

// stdToken 把 "GB/T 2910.11-2009" 拆成 代号/系列号/分部号/年份，便于分层排版。
type stdToken struct {
	Raw    string `json:"raw"`
	Org    string `json:"org"`
	Series string `json:"series"`
	Part   string `json:"part"`
	Year   string `json:"year"`
}

// rowView 是发给前端（以及模板）的一行：原始字段 + 解析结果。
type rowView struct {
	ID         string      `json:"id"`
	Fiber      string      `json:"fiber"`
	Method     string      `json:"method"`
	Std        string      `json:"std"`
	StdName    string      `json:"stdName"`
	Note       string      `json:"note"`
	FiberParts []fiberPart `json:"fiberParts"`
	Stds       []stdToken  `json:"stds"`
}

// Option 是下拉/facet 选项：名称 + 命中记录数。
type Option struct {
	Name  string `json:"name"`
	Count int    `json:"count"`
}

func isFiberSep(c rune) bool {
	return c == '/' || c == '／' || c == '、' || c == ';' || c == '；' || c == ',' || c == '，'
}

// parseFiber 把 "涤纶65%/棉35%" 拆成 [{涤纶 65} {棉 35}]。
func parseFiber(s string) []fiberPart {
	var out []fiberPart
	for _, part := range strings.FieldsFunc(s, isFiberSep) {
		part = strings.TrimSpace(part)
		if part == "" {
			continue
		}
		p := fiberPart{Name: part}
		if i := strings.IndexFunc(part, unicode.IsDigit); i >= 0 {
			name := strings.TrimSpace(part[:i])
			num := part[i:]
			j := 0
			for j < len(num) && num[j] >= '0' && num[j] <= '9' {
				j++
			}
			if n, err := strconv.Atoi(num[:j]); err == nil {
				p.Pct = n
				p.HasPct = true
			}
			if name != "" {
				p.Name = name
			}
		}
		out = append(out, p)
	}
	return out
}

var stdRe = regexp.MustCompile(`^([A-Za-z][A-Za-z/]*)\s+(\d+)(?:\.(\d+))?(?:-(\d{4}))?$`)

func parseStd(raw string) stdToken {
	t := stdToken{Raw: raw}
	if m := stdRe.FindStringSubmatch(raw); m != nil {
		t.Org, t.Series, t.Part, t.Year = m[1], m[2], m[3], m[4]
	}
	return t
}

// splitStds 把 "A；B；C" 拆成多枚标准号。
func splitStds(s string) []stdToken {
	var out []stdToken
	for _, raw := range strings.FieldsFunc(s, func(r rune) bool {
		return r == '；' || r == ';' || r == '，' || r == ',' || r == '\n'
	}) {
		raw = strings.TrimSpace(raw)
		if raw == "" {
			continue
		}
		out = append(out, parseStd(raw))
	}
	return out
}

func toView(r Row) rowView {
	return rowView{
		ID: r.ID, Fiber: r.Fiber, Method: r.Method,
		Std: r.Std, StdName: r.StdName, Note: r.Note,
		FiberParts: parseFiber(r.Fiber),
		Stds:       splitStds(r.Std),
	}
}

func toViews(rows []Row) []rowView {
	out := make([]rowView, 0, len(rows))
	for _, r := range rows {
		out = append(out, toView(r))
	}
	return out
}

// fiberOptions 下拉选项：原子纤维名 + 命中记录数。
func fiberOptions(rows []Row) []Option {
	count := map[string]int{}
	for _, r := range rows {
		seen := map[string]bool{}
		for _, p := range parseFiber(r.Fiber) {
			if p.Name == "" || seen[p.Name] {
				continue
			}
			seen[p.Name] = true
			count[p.Name]++
		}
	}
	return optionsFrom(count)
}

// methodOptions 下拉选项：检测方法原文 + 命中记录数。
func methodOptions(rows []Row) []Option {
	count := map[string]int{}
	for _, r := range rows {
		if r.Method != "" {
			count[r.Method]++
		}
	}
	return optionsFrom(count)
}

// stdFamilies 标准族 facet：按 "代号 系列号"（如 GB/T 2910）聚合，按命中数降序。
func stdFamilies(rows []Row) []Option {
	count := map[string]int{}
	for _, r := range rows {
		seen := map[string]bool{}
		for _, t := range splitStds(r.Std) {
			if t.Org == "" || t.Series == "" {
				continue
			}
			fam := t.Org + " " + t.Series
			if seen[fam] {
				continue
			}
			seen[fam] = true
			count[fam]++
		}
	}
	out := optionsFrom(count)
	sort.SliceStable(out, func(i, j int) bool {
		if out[i].Count != out[j].Count {
			return out[i].Count > out[j].Count
		}
		return out[i].Name < out[j].Name
	})
	return out
}

func optionsFrom(count map[string]int) []Option {
	out := make([]Option, 0, len(count))
	for name, n := range count {
		out = append(out, Option{Name: name, Count: n})
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Name < out[j].Name })
	return out
}

// ---------- 筛选与排序 ----------

// Query 是页面上的筛选条件，全部为大小写无关的子串匹配。
type Query struct {
	Q      string `json:"q"`      // 全字段关键词
	Fiber  string `json:"fiber"`  // 纤维成分（原子纤维名或原文片段）
	Method string `json:"method"` // 检测方法
	Std    string `json:"std"`    // 标准号
}

func parseQuery(r *http.Request) Query {
	v := r.URL.Query()
	return Query{
		Q:      strings.TrimSpace(v.Get("q")),
		Fiber:  strings.TrimSpace(v.Get("fiber")),
		Method: strings.TrimSpace(v.Get("method")),
		Std:    strings.TrimSpace(v.Get("std")),
	}
}

// Empty 表示没有任何筛选条件。
func (q Query) Empty() bool {
	return q.Q == "" && q.Fiber == "" && q.Method == "" && q.Std == ""
}

func containsFold(s, sub string) bool {
	return strings.Contains(strings.ToLower(s), strings.ToLower(sub))
}

// filterRows 对四个条件做 AND 过滤，空条件不参与。
func filterRows(rows []Row, q Query) []Row {
	out := make([]Row, 0, len(rows))
	for _, r := range rows {
		if q.Q != "" && !(containsFold(r.ID, q.Q) || containsFold(r.Fiber, q.Q) ||
			containsFold(r.Method, q.Q) || containsFold(r.Std, q.Q) ||
			containsFold(r.StdName, q.Q) || containsFold(r.Note, q.Q)) {
			continue
		}
		if !containsFold(r.Fiber, q.Fiber) || !containsFold(r.Method, q.Method) || !containsFold(r.Std, q.Std) {
			continue
		}
		out = append(out, r)
	}
	return out
}

// 可排序的列。
var sortFields = map[string]func(rowView) string{
	"id":      func(r rowView) string { return r.ID },
	"fiber":   func(r rowView) string { return r.Fiber },
	"method":  func(r rowView) string { return r.Method },
	"std":     func(r rowView) string { return r.Std },
	"stdname": func(r rowView) string { return r.StdName },
	"note":    func(r rowView) string { return r.Note },
}

type sortState struct {
	Key string // 空表示不排序（保持 CSV 原序）
	Dir string // "asc" / "desc"
}

func parseSort(r *http.Request) sortState {
	v := r.URL.Query()
	key := strings.ToLower(strings.TrimSpace(v.Get("sort")))
	if _, ok := sortFields[key]; !ok {
		return sortState{}
	}
	dir := "asc"
	if strings.EqualFold(strings.TrimSpace(v.Get("dir")), "desc") {
		dir = "desc"
	}
	return sortState{Key: key, Dir: dir}
}

func isDigitByte(c byte) bool { return c >= '0' && c <= '9' }

// compareSmart 做数字感知的字符串比较：数字段按数值比，其余按字节比（大小写无关）。
func compareSmart(a, b string) int {
	la, lb := strings.ToLower(a), strings.ToLower(b)
	ia, ib := 0, 0
	for ia < len(la) && ib < len(lb) {
		da, db := isDigitByte(la[ia]), isDigitByte(lb[ib])
		if da && db {
			ja, jb := ia, ib
			for ja < len(la) && isDigitByte(la[ja]) {
				ja++
			}
			for jb < len(lb) && isDigitByte(lb[jb]) {
				jb++
			}
			na := strings.TrimLeft(la[ia:ja], "0")
			nb := strings.TrimLeft(lb[ib:jb], "0")
			if len(na) != len(nb) {
				if len(na) < len(nb) {
					return -1
				}
				return 1
			}
			if c := strings.Compare(na, nb); c != 0 {
				return c
			}
			ia, ib = ja, jb
			continue
		}
		if la[ia] != lb[ib] {
			if la[ia] < lb[ib] {
				return -1
			}
			return 1
		}
		ia++
		ib++
	}
	switch {
	case len(la)-ia == 0 && len(lb)-ib == 0:
		return 0
	case len(la)-ia == 0:
		return -1
	default:
		return 1
	}
}

// sortRows 就地排序；key 为空时保持原顺序。
func sortRows(rows []rowView, s sortState) {
	field, ok := sortFields[s.Key]
	if !ok {
		return
	}
	sign := 1
	if s.Dir == "desc" {
		sign = -1
	}
	sort.SliceStable(rows, func(i, j int) bool {
		return sign*compareSmart(field(rows[i]), field(rows[j])) < 0
	})
}

// ---------- HTTP ----------

// payload 同时用作模板数据与 /api/rows 的 JSON 响应。
type payload struct {
	Rows        []rowView `json:"rows"`
	Total       int       `json:"total"`
	Hit         int       `json:"hit"`
	Q           Query     `json:"q"`
	Sort        string    `json:"sort"`
	Dir         string    `json:"dir"`
	FiberOpts   []Option  `json:"fiberOpts"`
	MethodOpts  []Option  `json:"methodOpts"`
	StdFamilies []Option  `json:"stdFamilies"`
	AIReady     bool      `json:"aiReady"`
	Page        string    `json:"-"`
}

type app struct {
	rows []Row
	tmpl *template.Template
	cfg  aiConfig
}

// build 按当前请求算出完整视图：筛选 → 排序 → 选项。
func (a *app) build(r *http.Request) payload {
	q := parseQuery(r)
	s := parseSort(r)
	views := toViews(filterRows(a.rows, q))
	sortRows(views, s)
	return payload{
		Rows:        views,
		Total:       len(a.rows),
		Hit:         len(views),
		Q:           q,
		Sort:        s.Key,
		Dir:         s.Dir,
		FiberOpts:   fiberOptions(a.rows),
		MethodOpts:  methodOptions(a.rows),
		StdFamilies: stdFamilies(a.rows),
		AIReady:     a.cfg.ready(),
		Page:        "query",
	}
}

// homeData 是主界面（/）的数据：概览统计 + 若干示例记录。
// Page / Total / Hit / StdFamilies / AIReady 供共用侧栏模板使用。
type homeData struct {
	Page           string
	Total          int
	Hit            int
	FiberCount     int
	MethodCount    int
	StdFamilyCount int
	StdFamilies    []Option
	AIReady        bool
	Samples        []Row
}

func (a *app) homeView() homeData {
	fams := stdFamilies(a.rows)
	samples := a.rows
	if len(samples) > 4 {
		samples = samples[:4]
	}
	return homeData{
		Page: "home", Total: len(a.rows), Hit: len(a.rows),
		FiberCount: len(fiberOptions(a.rows)), MethodCount: len(methodOptions(a.rows)),
		StdFamilyCount: len(fams), StdFamilies: fams, AIReady: a.cfg.ready(),
		Samples: samples,
	}
}

// handleHome 是打开软件后直接显示的主界面。
func (a *app) handleHome(w http.ResponseWriter, r *http.Request) {
	if r.URL.Path != "/" {
		http.NotFound(w, r)
		return
	}
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	if err := a.tmpl.ExecuteTemplate(w, "home.html", a.homeView()); err != nil {
		log.Printf("渲染主界面失败: %v", err)
	}
}

func (a *app) handleIndex(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	if err := a.tmpl.ExecuteTemplate(w, "index.html", a.build(r)); err != nil {
		log.Printf("渲染失败: %v", err)
	}
}

// handleRows 是筛选/排序的 JSON 接口：页面就地重绘，不再整页刷新。
func (a *app) handleRows(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		writeJSONError(w, http.StatusMethodNotAllowed, "只支持 GET")
		return
	}
	h := w.Header()
	h.Set("Content-Type", "application/json; charset=utf-8")
	h.Set("Cache-Control", "no-store")
	if err := json.NewEncoder(w).Encode(a.build(r)); err != nil {
		log.Printf("写 JSON 失败: %v", err)
	}
}

func envOr(key, def string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return def
}

// maskKey 只留前 4 位和后 2 位，避免日志泄露完整 key。
func maskKey(k string) string {
	r := []rune(k)
	if len(r) <= 6 {
		return "***"
	}
	return string(r[:4]) + "…" + string(r[len(r)-2:])
}

func main() {
	addr := flag.String("addr", ":8080", "监听地址")
	csvPath := flag.String("csv", "", "CSV 路径（默认 exe 同目录或当前目录的 data.csv）")
	aiBase := flag.String("ai-base", envOr("AI_BASE_URL", "http://127.0.0.1:7863/v1"), "OpenAI 兼容网关地址")
	aiKey := flag.String("ai-key", envOr("AI_API_KEY", ""), "模型 API Key")
	aiModel := flag.String("ai-model", envOr("AI_MODEL", "cn:deepseek-v4.1-flash"), "模型 id")
	flag.Parse()

	path, err := resolveCSV(*csvPath)
	if err != nil {
		log.Fatal(err)
	}
	rows, err := loadCSV(path)
	if err != nil {
		log.Fatal(err)
	}
	log.Printf("已加载 %s，共 %d 条", path, len(rows))

	tmpl, err := template.ParseFS(assets, "templates/*.html")
	if err != nil {
		log.Fatalf("解析模板失败: %v", err)
	}
	staticFS, err := fs.Sub(assets, "static")
	if err != nil {
		log.Fatal(err)
	}

	a := &app{rows: rows, tmpl: tmpl, cfg: aiConfig{Base: *aiBase, Key: *aiKey, Model: *aiModel}}

	mux := http.NewServeMux()
	mux.Handle("/static/", http.StripPrefix("/static/", http.FileServer(http.FS(staticFS))))
	mux.HandleFunc("/api/rows", a.handleRows)
	mux.HandleFunc("/api/ask", handleAsk(a.cfg, rows))
	mux.HandleFunc("/query", a.handleIndex)
	mux.HandleFunc("/query/", a.handleIndex)
	mux.HandleFunc("/", a.handleHome)

	if a.cfg.ready() {
		log.Printf("AI: %s @ %s（key %s）", a.cfg.Model, a.cfg.Base, maskKey(a.cfg.Key))
	} else {
		log.Printf("AI: 未配置模型，问答面板会提示设置方法")
	}

	shown := *addr
	if strings.HasPrefix(shown, ":") {
		shown = "localhost" + shown
	}
	log.Printf("服务已启动: http://%s", shown)
	log.Fatal(http.ListenAndServe(*addr, mux))
}
