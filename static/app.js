/* 纤维成分与检测标准 —— 前端交互
 * 目标：筛选/排序不整页刷新（fetch /api/rows 就地重绘），AI 对话持久化。
 * 约束：零依赖；所有数据都走 DOM API 拼装，绝不用 innerHTML 拼数据或模型输出。
 */
(function () {
  'use strict';

  var doc = document;
  var root = doc.documentElement;
  root.classList.remove('no-js');
  root.classList.add('js');

  var $ = function (id) { return doc.getElementById(id); };
  var i18n = window.FiberI18n ? window.FiberI18n.t : function (key) { return key; };

  function el(tag, cls, text) {
    var n = doc.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); }

  // ---------- 状态 ----------

  var state = { q: '', fiber: '', method: '', std: '', sort: '', dir: '', total: 0 };
  var rowsById = {};

  var form = $('filters');
  var fFiber = $('f-fiber');
  var fMethod = $('f-method');
  var fStd = $('f-std');
  var fQ = $('f-q');
  var tbody = $('tbody');
  var table = $('tbl');
  var emptyBox = $('empty');
  var emptySub = $('empty-sub');
  var countEl = $('count');
  var activeEl = $('active');
  var statusEl = $('status');
  var progressEl = $('progress');
  var facetsEl = $('facets');
  var aiScope = $('ai-scope');

  function readURL() {
    var sp = new URLSearchParams(location.search);
    state.q = sp.get('q') || '';
    state.fiber = sp.get('fiber') || '';
    state.method = sp.get('method') || '';
    state.std = sp.get('std') || '';
    state.sort = sp.get('sort') || '';
    state.dir = sp.get('dir') || '';
  }

  function readForm() {
    state.q = fQ.value.trim();
    state.std = fStd.value.trim();
    state.fiber = fFiber.value;
    state.method = fMethod.value;
  }

  function writeForm() {
    fQ.value = state.q;
    fStd.value = state.std;
    if (fFiber.value !== state.fiber) setSelect(fFiber, state.fiber);
    if (fMethod.value !== state.method) setSelect(fMethod, state.method);
  }

  function setSelect(sel, value) {
    for (var i = 0; i < sel.options.length; i++) {
      if (sel.options[i].value === value) { sel.selectedIndex = i; return; }
    }
    sel.selectedIndex = 0;
  }

  function params() {
    var sp = new URLSearchParams();
    if (state.q) sp.set('q', state.q);
    if (state.fiber) sp.set('fiber', state.fiber);
    if (state.method) sp.set('method', state.method);
    if (state.std) sp.set('std', state.std);
    if (state.sort) { sp.set('sort', state.sort); sp.set('dir', state.dir || 'asc'); }
    return sp;
  }

  // ---------- 高亮 ----------

  function escapeRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

  function terms() {
    var t = [state.q, state.std, state.fiber, state.method].filter(Boolean);
    t.sort(function (a, b) { return b.length - a.length; });
    return t;
  }

  var markRe = null;
  function buildMarkRe() {
    var t = terms();
    markRe = t.length ? new RegExp('(' + t.map(escapeRe).join('|') + ')', 'gi') : null;
  }

  // appendMarked 把 text 追加到 parent，命中词包 <mark>。
  function appendMarked(parent, text) {
    if (!text) return;
    if (!markRe) { parent.appendChild(doc.createTextNode(text)); return; }
    markRe.lastIndex = 0;
    var last = 0, m;
    while ((m = markRe.exec(text)) !== null) {
      if (m.index > last) parent.appendChild(doc.createTextNode(text.slice(last, m.index)));
      parent.appendChild(el('mark', null, m[0]));
      last = m.index + m[0].length;
      if (m[0].length === 0) markRe.lastIndex++;
    }
    if (last < text.length) parent.appendChild(doc.createTextNode(text.slice(last)));
  }

  // ---------- 渲染表格 ----------

  function compCell(row) {
    var td = el('td', 'col-fiber');
    var comp = el('div', 'comp');
    var bar = el('div', 'comp-bar');
    bar.setAttribute('aria-hidden', 'true');
    (row.fiberParts || []).forEach(function (p) {
      var seg = el('i');
      seg.style.flex = String(p.hasPct ? p.pct : 1);
      bar.appendChild(seg);
    });
    comp.appendChild(bar);
    var list = el('ul', 'comp-list');
    (row.fiberParts || []).forEach(function (p) {
      var li = el('li');
      var b = el('button', 'comp-item');
      b.type = 'button';
      b.setAttribute('data-fiber', p.name);
      b.title = i18n('table.filterFiber', { name: p.name });
      b.appendChild(doc.createTextNode(p.name));
      if (p.hasPct) b.appendChild(el('b', null, String(p.pct)));
      li.appendChild(b);
      list.appendChild(li);
    });
    comp.appendChild(list);
    td.appendChild(comp);
    return td;
  }

  function stdButton(t) {
    var b = el('button', 'std');
    b.type = 'button';
    b.setAttribute('data-copy', t.raw);
    b.title = i18n('table.copyStd');
    if (t.org) {
      b.appendChild(el('span', 'std-org', t.org));
      b.appendChild(doc.createTextNode(' '));
      b.appendChild(el('span', 'std-series', t.series));
      if (t.part) {
        b.appendChild(doc.createTextNode('.'));
        b.appendChild(el('span', 'std-part', t.part));
      }
      if (t.year) {
        b.appendChild(doc.createTextNode('-'));
        b.appendChild(el('span', 'std-year', t.year));
      }
    } else {
      b.appendChild(doc.createTextNode(t.raw));
    }
    return b;
  }

  function stdCell(row) {
    var td = el('td', 'col-std');
    var list = el('ul', 'stds');
    (row.stds || []).forEach(function (t) {
      var li = el('li');
      li.appendChild(stdButton(t));
      list.appendChild(li);
    });
    td.appendChild(list);
    return td;
  }

  function textCell(cls, text) {
    var td = el('td', cls);
    appendMarked(td, text || '');
    return td;
  }

  // 窄屏卡片列表用 data-label 做行内标签（与 SSR 模板保持一致）
  var CELL_LABELS = {
    'col-id': null,
    'col-fiber': 'query.fiber',
    'col-method': 'query.method',
    'col-std': 'query.std',
    'col-name': 'table.stdName',
    'col-note': 'table.note',
    'col-act': 'table.actions'
  };

  function renderRows(rows) {
    clear(tbody);
    rowsById = {};
    rows.forEach(function (row) {
      rowsById[row.id] = row;
      var tr = el('tr');
      tr.setAttribute('data-id', row.id);
      tr.tabIndex = 0;

      var idTd = el('td', 'col-id');
      idTd.setAttribute('data-label', 'ID');
      idTd.appendChild(el('span', 'id', row.id));
      tr.appendChild(idTd);
      tr.appendChild(compCell(row));
      tr.appendChild(textCell('col-method', row.method));
      tr.appendChild(stdCell(row));
      tr.appendChild(textCell('col-name', row.stdName));
      tr.appendChild(textCell('col-note', row.note));

      var actTd = el('td', 'col-act');
      var open = el('button', 'row-open', i18n('table.details'));
      open.type = 'button';
      open.setAttribute('data-open', row.id);
      open.setAttribute('aria-label', i18n('table.viewDetails', { id: row.id }));
      actTd.appendChild(open);
      tr.appendChild(actTd);

      for (var c = 0; c < tr.cells.length; c++) {
        var labKey = CELL_LABELS[tr.cells[c].className];
        if (labKey) tr.cells[c].setAttribute('data-label', i18n(labKey));
      }

      tbody.appendChild(tr);
    });
  }

  function renderCount(hit, total) {
    clear(countEl);
    countEl.appendChild(doc.createTextNode(i18n('query.hit') + ' '));
    countEl.appendChild(el('b', null, String(hit)));
    countEl.appendChild(doc.createTextNode(' ' + i18n('query.ofTotal', { total: total })));
    countEl.classList.remove('tick');
    void countEl.offsetWidth; // 重新触发淡入
    countEl.classList.add('tick');
    var navHit = $('nav-hit');
    if (navHit) navHit.textContent = String(hit);
  }

  var FILTER_LABELS = { fiber: 'filter.fiber', method: 'filter.method', std: 'filter.std', q: 'filter.q' };

  function renderActive() {
    clear(activeEl);
    ['fiber', 'method', 'std', 'q'].forEach(function (key) {
      if (!state[key]) return;
      var chip = el('button', 'chip chip-active');
      chip.type = 'button';
      chip.setAttribute('data-clear', key);
      chip.title = i18n('filter.remove');
      chip.appendChild(doc.createTextNode(i18n(FILTER_LABELS[key]) + (window.FiberI18n.getLanguage() === 'zh' ? '：' : ': ') + state[key]));
      chip.appendChild(el('span', 'chip-x', '×'));
      activeEl.appendChild(chip);
    });
  }

  function renderFacets(families) {
    clear(facetsEl);
    facetsEl.appendChild(el('span', 'facets-label', i18n('query.facets')));
    (families || []).forEach(function (f) {
      var a = el('a', 'chip facet');
      a.href = '/query?std=' + encodeURIComponent(f.name);
      a.setAttribute('data-std', f.name);
      a.appendChild(doc.createTextNode(f.name));
      a.appendChild(el('span', 'chip-n', String(f.count)));
      if (state.std && f.name.toLowerCase().indexOf(state.std.toLowerCase()) >= 0) {
        a.classList.add('on');
      }
      facetsEl.appendChild(a);
    });
    // 侧栏里的标准族快捷项与主区域保持同一选中态
    var sideItems = doc.querySelectorAll('#nav-group-std .nav-subitem');
    for (var i = 0; i < sideItems.length; i++) {
      var s = sideItems[i];
      var fam = s.getAttribute('data-std') || '';
      s.classList.toggle('on', !!state.std && fam.toLowerCase().indexOf(state.std.toLowerCase()) >= 0);
    }
  }

  function syncOptions(sel, opts, value) {
    var sig = window.FiberI18n.getLanguage() + ':' + JSON.stringify(opts);
    if (sel.getAttribute('data-sig') !== sig) {
      clear(sel);
      sel.appendChild(new Option(i18n('query.all'), ''));
      (opts || []).forEach(function (o) {
        var count = window.FiberI18n.getLanguage() === 'zh' ? o.name + '（' + o.count + '）' : o.name + ' (' + o.count + ')';
        sel.appendChild(new Option(count, o.name));
      });
      sel.setAttribute('data-sig', sig);
    }
    setSelect(sel, value);
  }

  function renderSort() {
    var ths = table.tHead.rows[0].cells;
    for (var i = 0; i < ths.length; i++) {
      var th = ths[i];
      var key = th.getAttribute('data-key');
      if (!key) continue;
      th.classList.add('sortable');
      th.tabIndex = 0;
      var on = key === state.sort;
      th.setAttribute('aria-sort', on ? (state.dir === 'desc' ? 'descending' : 'ascending') : 'none');
      if (on) th.setAttribute('data-dir', state.dir || 'asc');
      else th.removeAttribute('data-dir');
    }
  }

  function updateScope() {
    var parts = [];
    if (state.fiber) parts.push(i18n('filter.scopeFiber', { value: state.fiber }));
    if (state.method) parts.push(i18n('filter.scopeMethod', { value: state.method }));
    if (state.std) parts.push(i18n('filter.scopeStd', { value: state.std }));
    if (state.q) parts.push(i18n('filter.scopeQ', { value: state.q }));
    clear(aiScope);
    aiScope.appendChild(doc.createTextNode(i18n('scope.all', { total: state.total })));
    aiScope.appendChild(doc.createTextNode(parts.length ? i18n('scope.filtered', { filters: parts.join(window.FiberI18n.getLanguage() === 'zh' ? '，' : ', ') }) : ''));
  }

  function renderAll(data) {
    state.total = data.total;
    state.sort = data.sort || '';
    state.dir = data.dir || '';
    buildMarkRe();
    renderRows(data.rows || []);
    renderCount(data.hit, data.total);
    renderActive();
    renderFacets(data.stdFamilies);
    syncOptions(fFiber, data.fiberOpts, state.fiber);
    syncOptions(fMethod, data.methodOpts, state.method);
    renderSort();
    updateScope();
    emptyBox.hidden = (data.rows || []).length > 0;
    table.parentNode.hidden = (data.rows || []).length === 0;
    if (!data.rows || !data.rows.length) {
      var conds = [];
      ['fiber', 'method', 'std', 'q'].forEach(function (k) {
        if (state[k]) conds.push(i18n(FILTER_LABELS[k]) + (window.FiberI18n.getLanguage() === 'zh' ? '：' : ': ') + state[k]);
      });
      emptySub.textContent = conds.length ? i18n('query.emptyConditions', { conditions: conds.join(window.FiberI18n.getLanguage() === 'zh' ? '，' : ', ') }) : i18n('query.emptyNone');
    }
    setStatus('');
  }

  // ---------- 取数 ----------

  var seq = 0;
  var inflight = null;

  function setStatus(text, retry) {
    clear(statusEl);
    if (!text) return;
    if (retry) {
      var b = el('button', 'status-retry', text);
      b.type = 'button';
      b.addEventListener('click', function () { refresh(); });
      statusEl.appendChild(b);
    } else {
      statusEl.appendChild(doc.createTextNode(text));
    }
  }

  function refresh() {
    var my = ++seq;
    if (inflight) inflight.abort();
    var ctrl = new AbortController();
    inflight = ctrl;
    progressEl.classList.add('on');
    var sp = params();
    var qs = sp.toString();
    history.replaceState(null, '', qs ? '?' + qs : location.pathname);

    fetch('/api/rows' + (qs ? '?' + qs : ''), { signal: ctrl.signal, headers: { Accept: 'application/json' } })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (data) {
        if (my !== seq) return;
        inflight = null;
        progressEl.classList.remove('on');
        renderAll(data);
      })
      .catch(function (e) {
        if (e.name === 'AbortError' || my !== seq) return;
        inflight = null;
        progressEl.classList.remove('on');
        setStatus(i18n('status.retry'), true);
      });
  }

  var timer = null;
  function scheduleRefresh(delay) {
    if (timer) clearTimeout(timer);
    timer = setTimeout(function () { timer = null; readForm(); refresh(); }, delay);
  }

  function applyFilter(patch) {
    Object.keys(patch).forEach(function (k) { state[k] = patch[k]; });
    writeForm();
    refresh();
  }

  function clearAll() {
    applyFilter({ q: '', fiber: '', method: '', std: '' });
  }

  // ---------- 事件：筛选 ----------

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (timer) { clearTimeout(timer); timer = null; }
    readForm();
    refresh();
  });

  [fFiber, fMethod].forEach(function (sel) {
    sel.addEventListener('change', function () { readForm(); refresh(); });
  });
  [fStd, fQ].forEach(function (inp) {
    inp.addEventListener('input', function () { scheduleRefresh(200); });
  });

  $('btn-reset').addEventListener('click', function (e) { e.preventDefault(); clearAll(); });
  $('empty-reset').addEventListener('click', function (e) { e.preventDefault(); clearAll(); });

  facetsEl.addEventListener('click', function (e) {
    var a = e.target.closest ? e.target.closest('[data-std]') : null;
    if (!a) return;
    e.preventDefault();
    var fam = a.getAttribute('data-std');
    applyFilter({ std: state.std === fam ? '' : fam });
  });

  activeEl.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-clear]') : null;
    if (!b) return;
    var patch = {};
    patch[b.getAttribute('data-clear')] = '';
    applyFilter(patch);
  });

  // ---------- 事件：排序 ----------

  function cycleSort(key) {
    if (state.sort !== key) { state.sort = key; state.dir = 'asc'; }
    else if (state.dir === 'asc') { state.dir = 'desc'; }
    else { state.sort = ''; state.dir = ''; }
    refresh();
  }

  table.tHead.addEventListener('click', function (e) {
    var th = e.target.closest ? e.target.closest('th[data-key]') : null;
    if (th) cycleSort(th.getAttribute('data-key'));
  });
  table.tHead.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    var th = e.target.closest ? e.target.closest('th[data-key]') : null;
    if (!th) return;
    e.preventDefault();
    cycleSort(th.getAttribute('data-key'));
  });

  // ---------- 事件：表格行 ----------

  function focusRow(id) {
    var tr = tbody.querySelector('tr[data-id="' + id + '"]');
    if (!tr) {
      toast(i18n('toast.rowMissing', { id: id }));
      return;
    }
    tr.scrollIntoView({ block: 'center', behavior: 'smooth' });
    tr.classList.remove('flash');
    void tr.offsetWidth;
    tr.classList.add('flash');
    tr.focus({ preventScroll: true });
    setTimeout(function () { tr.classList.remove('flash'); }, 1800);
  }

  tbody.addEventListener('click', function (e) {
    var t = e.target;
    var copyBtn = t.closest ? t.closest('[data-copy]') : null;
    if (copyBtn) { var copied = copyBtn.getAttribute('data-copy'); copy(copied, i18n('toast.copied', { value: copied })); return; }

    var fiberBtn = t.closest ? t.closest('[data-fiber]') : null;
    if (fiberBtn) {
      var name = fiberBtn.getAttribute('data-fiber');
      applyFilter({ fiber: state.fiber === name ? '' : name });
      return;
    }

    var openBtn = t.closest ? t.closest('[data-open]') : null;
    if (openBtn) { openDrawer(openBtn.getAttribute('data-open'), openBtn); return; }

    var tr = t.closest ? t.closest('tr[data-id]') : null;
    if (tr) openDrawer(tr.getAttribute('data-id'), tr);
  });

  tbody.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter') return;
    var tr = e.target.closest ? e.target.closest('tr[data-id]') : null;
    if (!tr || e.target !== tr) return;
    e.preventDefault();
    openDrawer(tr.getAttribute('data-id'), tr);
  });

  // ---------- 详情抽屉 ----------

  var drawer = $('drawer');
  var drawerBody = $('drawer-body');
  var drawerBackdrop = $('drawer-backdrop');
  var drawerTitle = $('drawer-title');
  var drawerClose = $('drawer-close');
  var lastFocus = null;
  var openDrawerId = null;

  function drawerSection(title, node) {
    var sec = el('section', 'd-sec');
    sec.appendChild(el('h3', 'd-sec-title', title));
    sec.appendChild(node);
    return sec;
  }

  function openDrawer(id, trigger) {
    var row = rowsById[id];
    if (!row) return;
    lastFocus = trigger || doc.activeElement;
    openDrawerId = id;
    drawerTitle.textContent = i18n('drawer.recordTitle', { id: id });
    clear(drawerBody);

    var comp = el('div', 'comp');
    var bar = el('div', 'comp-bar');
    bar.setAttribute('aria-hidden', 'true');
    (row.fiberParts || []).forEach(function (p) {
      var seg = el('i');
      seg.style.flex = String(p.hasPct ? p.pct : 1);
      bar.appendChild(seg);
    });
    comp.appendChild(bar);
    var list = el('ul', 'comp-list');
    (row.fiberParts || []).forEach(function (p) {
      var li = el('li');
      var b = el('button', 'comp-item');
      b.type = 'button';
      b.setAttribute('data-fiber', p.name);
      b.appendChild(doc.createTextNode(p.name));
      if (p.hasPct) b.appendChild(el('b', null, String(p.pct)));
      li.appendChild(b);
      list.appendChild(li);
    });
    comp.appendChild(list);
    drawerBody.appendChild(drawerSection(i18n('drawer.fiber'), comp));

    drawerBody.appendChild(drawerSection(i18n('drawer.method'), el('p', 'd-text', row.method || '—')));
    drawerBody.appendChild(drawerSection(i18n('drawer.stdName'), el('p', 'd-text d-name', row.stdName || '—')));

    var stds = el('ul', 'stds');
    (row.stds || []).forEach(function (t) {
      var li = el('li');
      li.appendChild(stdButton(t));
      stds.appendChild(li);
    });
    drawerBody.appendChild(drawerSection(i18n('drawer.std'), stds));

    drawerBody.appendChild(drawerSection(i18n('drawer.note'), el('p', 'd-text', row.note || '—')));

    var actions = el('div', 'd-actions');
    var copyRow = el('button', 'btn btn-ghost', i18n('drawer.copyRow'));
    copyRow.type = 'button';
    copyRow.addEventListener('click', function () {
      copy([row.id, row.fiber, row.method, row.std, row.stdName, row.note].join('\t'), i18n('drawer.copiedRow', { id: row.id }));
    });
    actions.appendChild(copyRow);
    drawerBody.appendChild(actions);

    drawerBackdrop.hidden = false;
    drawer.hidden = false;
    requestAnimationFrame(function () {
      drawer.classList.add('open');
      drawerBackdrop.classList.add('open');
      drawerClose.focus();
    });
  }

  function closeDrawer() {
    if (drawer.hidden) return;
    drawer.classList.remove('open');
    drawerBackdrop.classList.remove('open');
    drawer.hidden = true;
    drawerBackdrop.hidden = true;
    if (lastFocus && lastFocus.focus) lastFocus.focus();
    lastFocus = null;
    openDrawerId = null;
  }

  drawerClose.addEventListener('click', closeDrawer);
  drawerBackdrop.addEventListener('click', closeDrawer);
  drawer.addEventListener('click', function (e) {
    var t = e.target;
    var copyBtn = t.closest ? t.closest('[data-copy]') : null;
    if (copyBtn) { var copied = copyBtn.getAttribute('data-copy'); copy(copied, i18n('toast.copied', { value: copied })); return; }
    var fiberBtn = t.closest ? t.closest('[data-fiber]') : null;
    if (fiberBtn) {
      var name = fiberBtn.getAttribute('data-fiber');
      closeDrawer();
      applyFilter({ fiber: state.fiber === name ? '' : name });
    }
  });

  // 抽屉内焦点循环
  drawer.addEventListener('keydown', function (e) {
    if (e.key !== 'Tab') return;
    var items = drawer.querySelectorAll('button, [href], [tabindex]:not([tabindex="-1"])');
    if (!items.length) return;
    var first = items[0], last = items[items.length - 1];
    if (e.shiftKey && doc.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && doc.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  // ---------- toast / 复制 ----------

  var toasts = $('toasts');

  function toast(msg) {
    var t = el('div', 'toast', msg);
    toasts.appendChild(t);
    requestAnimationFrame(function () { t.classList.add('on'); });
    setTimeout(function () {
      t.classList.remove('on');
      setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 250);
    }, 2200);
  }

  function copy(text, msg) {
    var done = function () { toast(msg || i18n('toast.copyDone')); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text, done); });
    } else {
      fallbackCopy(text, done);
    }
  }

  function fallbackCopy(text, done) {
    var ta = el('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    doc.body.appendChild(ta);
    ta.select();
    try { doc.execCommand('copy'); done(); } catch (e) { toast(i18n('toast.copyFailed')); }
    doc.body.removeChild(ta);
  }

  // ---------- 全局快捷键 ----------

  doc.addEventListener('keydown', function (e) {
    var inField = /^(INPUT|TEXTAREA|SELECT)$/.test(doc.activeElement.tagName);

    if ((e.key === 'k' || e.key === 'K') && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      fQ.focus();
      fQ.select();
      return;
    }
    if (e.key === '/' && !inField && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      fQ.focus();
      fQ.select();
      return;
    }
    if (e.key === 'Escape') {
      if (!drawer.hidden) { closeDrawer(); return; }
      if (aiBusy()) { aiStop(); return; }
      if (form.contains(doc.activeElement)) {
        if (state.q || state.fiber || state.method || state.std) { clearAll(); }
        else doc.activeElement.blur();
      }
    }
  });

  [fStd, fQ].forEach(function (inp) {
    inp.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        if (timer) { clearTimeout(timer); timer = null; }
        readForm();
        refresh();
      }
    });
  });

  // ---------- AI 问答 ----------

  var CHAT_KEY = 'fiberdb.chat.v1';
  var COLLAPSE_KEY = 'fiberdb.ai.collapsed';
  var aiPanel = $('ai');
  var aiLog = $('ai-log');
  var aiForm = $('ai-form');
  var aiInput = $('ai-input');
  var aiSend = $('ai-send');
  var aiClear = $('ai-clear');
  var aiCollapse = $('ai-collapse');
  var aiRail = $('ai-rail');
  var aiSuggest = $('ai-suggest');
  var shell = $('shell');

  var chat = { messages: [], history: [] };
  var controller = null;
  var busy = false;
  var tick = null;
  var startedAt = 0;

  function store() {
    try { localStorage.setItem(CHAT_KEY, JSON.stringify(chat)); } catch (e) {}
  }

  function load() {
    try {
      var raw = localStorage.getItem(CHAT_KEY);
      if (!raw) return;
      var data = JSON.parse(raw);
      if (data && Array.isArray(data.messages)) chat.messages = data.messages;
      if (data && Array.isArray(data.history)) chat.history = data.history;
    } catch (e) {}
  }

  function aiBusy() { return busy; }

  // 轻量 Markdown：段落、- 列表、1. 列表、**加粗**、`代码`，并把 ID/标准号变成可点 chip。
  var INLINE_RE = /(\*\*[^*]+\*\*|`[^`]+`|\bF\d{3}\b|(?:GB\/T|FZ\/T|QB\/T|ISO|AATCC)\s?\d+(?:\.\d+)*-\d{4})/g;

  function appendInline(parent, str) {
    INLINE_RE.lastIndex = 0;
    var last = 0, m;
    while ((m = INLINE_RE.exec(str)) !== null) {
      if (m.index > last) parent.appendChild(doc.createTextNode(str.slice(last, m.index)));
      var tok = m[0];
      if (tok.indexOf('**') === 0) {
        parent.appendChild(el('strong', null, tok.slice(2, -2)));
      } else if (tok.charAt(0) === '`') {
        parent.appendChild(el('code', null, tok.slice(1, -1)));
      } else if (/^F\d{3}$/.test(tok)) {
        var b = el('button', 'chip ref', tok);
        b.type = 'button';
        b.setAttribute('data-ref-id', tok);
        b.title = i18n('ai.locate', { id: tok });
        parent.appendChild(b);
      } else {
        var s = el('button', 'chip ref', tok);
        s.type = 'button';
        s.setAttribute('data-ref-std', tok);
        s.title = i18n('ai.filterStd');
        parent.appendChild(s);
      }
      last = m.index + tok.length;
    }
    if (last < str.length) parent.appendChild(doc.createTextNode(str.slice(last)));
  }

  var LIST_RE = /^\s*([-*•]|\d+[.)、])\s+(.*)$/;

  function renderRich(node, text) {
    clear(node);
    var lines = String(text).split('\n');
    var i = 0;
    while (i < lines.length) {
      var line = lines[i];
      if (!line.trim()) { i++; continue; }
      if (LIST_RE.test(line)) {
        var ordered = /^\s*\d/.test(line);
        var list = el(ordered ? 'ol' : 'ul', 'md-list');
        while (i < lines.length && LIST_RE.test(lines[i])) {
          var mm = LIST_RE.exec(lines[i]);
          var li = el('li');
          appendInline(li, mm[2]);
          list.appendChild(li);
          i++;
        }
        node.appendChild(list);
        continue;
      }
      var p = el('p', 'md-p');
      appendInline(p, line.trim());
      node.appendChild(p);
      i++;
    }
  }

  function msgNode(msg, index) {
    var wrap = el('div', 'msg ' + (msg.role === 'ai' ? 'bot' : msg.role));
    var bubble = el('div', 'bubble');
    if (msg.err) bubble.classList.add('err');
    if (msg.role === 'ai') {
      if (msg.text) renderRich(bubble, msg.text);
      else if (msg.pending) bubble.classList.add('typing');
    } else {
      bubble.textContent = msg.text;
    }
    wrap.appendChild(bubble);

    if (msg.role === 'ai' && msg.text) {
      var acts = el('div', 'msg-actions');
      var cp = el('button', 'btn btn-quiet', i18n('ai.copy'));
      cp.type = 'button';
      cp.addEventListener('click', function () { copy(msg.text, i18n('ai.copiedAnswer')); });
      acts.appendChild(cp);
      var rt = el('button', 'btn btn-quiet', i18n('ai.retry'));
      rt.type = 'button';
      rt.disabled = busy;
      rt.addEventListener('click', function () { retry(index); });
      acts.appendChild(rt);
      wrap.appendChild(acts);
    }
    return wrap;
  }

  function renderChat() {
    clear(aiLog);
    if (!chat.messages.length) {
      var greet = el('div', 'msg bot');
      var gb = el('div', 'bubble');
      gb.textContent = i18n('ai.greeting');
      greet.appendChild(gb);
      aiLog.appendChild(greet);
    } else {
      chat.messages.forEach(function (m, i) { aiLog.appendChild(msgNode(m, i)); });
    }
    aiSuggest.hidden = chat.messages.length > 0;
    aiLog.scrollTop = aiLog.scrollHeight;
  }

  function setBusy(v) {
    busy = v;
    aiSend.textContent = v ? i18n('ai.stop') : i18n('ai.send');
    aiSend.classList.toggle('btn-stop', v);
    aiClear.disabled = v;
    var rts = aiLog.querySelectorAll('.msg-actions button');
    for (var i = 0; i < rts.length; i++) rts[i].disabled = v;
    if (v) {
      startedAt = Date.now();
      tick = setInterval(updateElapsed, 500);
      updateElapsed();
    } else if (tick) {
      clearInterval(tick);
      tick = null;
    }
  }

  function updateElapsed() {
    var el2 = aiLog.querySelector('.msg.bot:last-child .elapsed');
    if (!el2) return;
    var s = Math.floor((Date.now() - startedAt) / 1000);
    el2.textContent = s >= 20 ? i18n('ai.slow', { seconds: s }) : i18n('ai.generating', { seconds: s });
  }

  function currentFilter() {
    return { q: state.q, fiber: state.fiber, method: state.method, std: state.std };
  }

  function ask(text) {
    if (busy) return;
    chat.messages.push({ role: 'user', text: text });
    chat.history.push({ role: 'user', content: text });
    var aiMsg = { role: 'ai', text: '', pending: true };
    chat.messages.push(aiMsg);
    renderChat();
    store();
    setBusy(true);

    var bubble = aiLog.lastChild.querySelector('.bubble');
    var elapsed = el('span', 'elapsed', i18n('ai.generating', { seconds: 0 }));
    aiLog.lastChild.appendChild(elapsed);

    controller = new AbortController();
    var answer = '';

    fetch('/api/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: text, history: chat.history.slice(-8), filter: currentFilter() }),
      signal: controller.signal
    }).then(function (res) {
      if (!res.ok) {
        return res.json().catch(function () { return {}; }).then(function (b) {
          throw new Error(b.error || ('HTTP ' + res.status));
        });
      }
      var reader = res.body.getReader();
      var decoder = new TextDecoder();
      var buf = '';
      var done = false;

      function handleFrame(frame) {
        if (frame.indexOf('data:') !== 0) return;
        var dataStr = frame.slice(5).trim();
        if (dataStr === '[DONE]') { done = true; return; }
        var obj = JSON.parse(dataStr);
        if (obj.error) throw new Error(obj.error);
        if (obj.t) {
          answer += obj.t;
          aiMsg.text = answer;
          aiMsg.pending = true;
          renderRich(bubble, answer);
          bubble.classList.add('typing');
          aiLog.scrollTop = aiLog.scrollHeight;
        }
      }

      function pump() {
        return reader.read().then(function (step) {
          if (step.done || done) return;
          buf += decoder.decode(step.value, { stream: true });
          var cut;
          while ((cut = buf.indexOf('\n\n')) >= 0) {
            var frame = buf.slice(0, cut);
            buf = buf.slice(cut + 2);
            handleFrame(frame);
            if (done) return;
          }
          return pump();
        });
      }
      return pump();
    }).then(function () {
      finish(answer ? null : i18n('ai.noContent'));
    }).catch(function (e) {
      if (e.name === 'AbortError') {
        var stopped = i18n('ai.stopped');
        finish(answer ? stopped : null, answer ? answer + '\n\n' + stopped : stopped);
      } else {
        finish(i18n('ai.error', { message: e.message }));
      }
    });

    function finish(errText, finalText) {
      aiMsg.pending = false;
      if (finalText != null) aiMsg.text = finalText;
      if (errText) {
        aiMsg.err = true;
        aiMsg.text = finalText != null ? finalText : errText;
      }
      if (aiMsg.text && !aiMsg.err) chat.history.push({ role: 'assistant', content: aiMsg.text });
      controller = null;
      setBusy(false);
      renderChat();
      store();
      aiInput.focus();
    }
  }

  function aiStop() {
    if (controller) controller.abort();
  }

  function retry(index) {
    if (busy) return;
    var msg = chat.messages[index];
    if (!msg || msg.role !== 'ai') return;
    var q = '';
    for (var i = index - 1; i >= 0; i--) {
      if (chat.messages[i].role === 'user') { q = chat.messages[i].text; break; }
    }
    chat.messages.splice(index, 1);
    if (chat.history.length && chat.history[chat.history.length - 1].role === 'assistant') chat.history.pop();
    if (chat.history.length && chat.history[chat.history.length - 1].role === 'user') chat.history.pop();
    renderChat();
    store();
    if (q) ask(q);
  }

  function submitAsk() {
    if (busy) { aiStop(); return; }
    var text = aiInput.value.trim();
    if (!text) return;
    aiInput.value = '';
    autoGrow();
    ask(text);
  }

  function autoGrow() {
    aiInput.style.height = 'auto';
    aiInput.style.height = Math.min(aiInput.scrollHeight, 160) + 'px';
  }

  aiForm.addEventListener('submit', function (e) { e.preventDefault(); submitAsk(); });

  aiInput.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      submitAsk();
    }
  });
  aiInput.addEventListener('input', autoGrow);

  aiClear.addEventListener('click', function () {
    if (busy) return;
    chat = { messages: [], history: [] };
    renderChat();
    store();
  });

  aiSuggest.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-q]') : null;
    if (!b || busy) return;
    ask(b.getAttribute('data-q'));
  });

  aiLog.addEventListener('click', function (e) {
    var t = e.target;
    var idBtn = t.closest ? t.closest('[data-ref-id]') : null;
    if (idBtn) { focusRow(idBtn.getAttribute('data-ref-id')); return; }
    var stdBtn = t.closest ? t.closest('[data-ref-std]') : null;
    if (stdBtn) {
      var raw = stdBtn.getAttribute('data-ref-std');
      var series = raw.replace(/^[A-Za-z/]+\s*/, '').split(/[.\-]/)[0];
      applyFilter({ std: series || raw });
      toast(i18n('toast.filtered', { value: series || raw }));
    }
  });

  // 面板折叠（桌面收成竖条，窄屏收成悬浮按钮）
  function setCollapsed(v) {
    shell.classList.toggle('ai-collapsed', v);
    aiCollapse.setAttribute('aria-expanded', String(!v));
    aiRail.setAttribute('aria-expanded', String(!v));
    aiPanel.hidden = v;
    aiRail.hidden = !v;
    try { localStorage.setItem(COLLAPSE_KEY, v ? '1' : '0'); } catch (e) {}
  }

  aiCollapse.addEventListener('click', function () { setCollapsed(true); });
  aiRail.addEventListener('click', function () { setCollapsed(false); aiInput.focus(); });

  // ---------- 左侧导航 ----------

  var sidebar = $('sidebar');
  var navLinks = sidebar.querySelectorAll('.nav-link[data-nav]');

  function setNavActive(a) {
    for (var i = 0; i < navLinks.length; i++) {
      navLinks[i].classList.remove('is-active');
      navLinks[i].removeAttribute('aria-current');
    }
    if (a) { a.classList.add('is-active'); a.setAttribute('aria-current', 'page'); }
  }

  function scrollToEl(id) {
    var n = $(id);
    if (n && n.scrollIntoView) n.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  sidebar.addEventListener('click', function (e) {
    var a = e.target.closest ? e.target.closest('[data-nav]') : null;
    if (!a) return;
    var act = a.getAttribute('data-nav');

    if (act === 'table') {
      e.preventDefault();
      clearAll();
      setNavActive(a);
      scrollToEl('results');
    } else if (act === 'filter') {
      e.preventDefault();
      setNavActive(a);
      scrollToEl('filters');
      if (fQ.focus) fQ.focus({ preventScroll: true });
      fQ.select();
    } else if (act === 'ai') {
      e.preventDefault();
      setNavActive(a);
      if (shell.classList.contains('ai-collapsed')) setCollapsed(false);
      if (aiInput.focus) aiInput.focus();
    } else if (act === 'std') {
      e.preventDefault();
      var fam = a.getAttribute('data-std');
      applyFilter({ std: state.std === fam ? '' : fam });
      var grp = $('nav-group-std');
      setNavActive(grp ? grp.querySelector('.nav-link') : null);
    } else if (act === 'group-std' || act === 'group-about') {
      // 保留 <details> 原生的展开/收起，只同步高亮
      setNavActive(a);
    }
  });

  // ---------- 启动 ----------
  // 表头吸顶要避开吸顶的工具条：把工具条实际高度写进 --toolbar-h
  function syncToolbarHeight() {
    var h = form.offsetHeight;
    if (h) root.style.setProperty('--toolbar-h', h + 'px');
  }

  syncToolbarHeight();
  window.addEventListener('resize', syncToolbarHeight);
  if (window.ResizeObserver) new ResizeObserver(syncToolbarHeight).observe(form);


  var entryHash = location.hash; // 先存下来：refresh() 的 replaceState 会丢掉 hash

  readURL();
  writeForm();
  load();
  renderChat();
  try { setCollapsed(localStorage.getItem(COLLAPSE_KEY) === '1'); } catch (e) { setCollapsed(false); }
  refresh(); // 首屏已由服务端渲染；这里用同一份数据重绘成带高亮的结构

  // 从主界面带锚点进入：#filters 聚焦搜索，#ai 展开问答面板
  function applyEntryHash(hash) {
    if (hash === '#filters') {
      scrollToEl('filters');
      if (fQ.focus) fQ.focus({ preventScroll: true });
      fQ.select();
      setNavActive(sidebar.querySelector('[data-nav="filter"]'));
    } else if (hash === '#ai') {
      if (shell.classList.contains('ai-collapsed')) setCollapsed(false);
      if (aiInput.focus) aiInput.focus();
      setNavActive(sidebar.querySelector('[data-nav="ai"]'));
    }
  }
  applyEntryHash(entryHash);

  window.addEventListener('fiberdb:language', function () {
    refresh();
    if (!busy) renderChat();
    setBusy(busy);
    if (openDrawerId && !drawer.hidden) openDrawer(openDrawerId);
    setTimeout(syncToolbarHeight, 0);
  });
})();
