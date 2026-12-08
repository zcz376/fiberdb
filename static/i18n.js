/* 轻量国际化：静态文案由 data-i18n 驱动，动态文案由 FiberI18n.t 生成。 */
(function () {
  'use strict';

  var STORAGE_KEY = 'fiberdb.language';
  var messages = {
    zh: {
      'app.title': '纤维成分与检测标准',
      'app.homeTitle': '主界面 · 纤维成分与检测标准',
      'app.queryTitle': '对照表 · 纤维成分与检测标准',
      'language.switch': 'Switch to English',
      'language.short': 'EN',
      'nav.aria': '主导航',
      'nav.functionalAria': '功能导航',
      'nav.subtitle': '纤维成分与检测标准',
      'nav.workspace': '工作区',
      'nav.home': '主界面',
      'nav.table': '对照表',
      'nav.filter': '条件筛选',
      'nav.std': '标准族',
      'nav.ai': 'AI 问答',
      'nav.aiOn': '已启用',
      'nav.aiOff': '未启用',
      'nav.help': '帮助',
      'nav.about': '使用说明',
      'nav.aboutShortcut': '按 <kbd>/</kbd> 或 <kbd>Ctrl</kbd>+<kbd>K</kbd> 聚焦关键词；点击表格里的成分或标准号可快捷筛选。',
      'nav.aboutData': '数据来自 <code>data.csv</code>，仅 {total} 条示例，不可作为检测或合规依据。',
      'nav.matches': '命中',
      'nav.total': '/ 共 {total} 条',
      'nav.note': '本地 CSV 数据 · Go 标准库零依赖',
      'home.skip': '跳到主内容',
      'home.eyebrow': 'FIBERDB · 本地数据工作台',
      'home.title': '纤维成分与检测标准',
      'home.lead': '一张表对照纤维成分、检测方法与标准号；支持条件筛选、按标准族浏览，并可就当前数据向 AI 提问。数据全部来自本地 CSV，不依赖外部服务。',
      'home.openTable': '打开对照表 →',
      'home.askAi': '问问 AI',
      'home.overviewAria': '数据概览',
      'home.totalRecords': '记录总数',
      'home.sampleRecords': '条示例数据',
      'home.fibers': '纤维成分',
      'home.fiberTypes': '种原子成分',
      'home.methods': '检测方法',
      'home.methodTypes': '类方法原文',
      'home.stdFamilies': '标准族',
      'home.stdSeries': '个标准系列',
      'home.start': '从这里开始',
      'home.start1': '① 浏览完整对照表',
      'home.start1Sub': '筛选 · 排序 · 详情',
      'home.start2': '② 按条件筛选',
      'home.start2Sub': '成分 / 方法 / 标准号 / 关键词',
      'home.start3': '③ AI 问答',
      'home.start3Sub': '基于当前数据提问',
      'home.navNote': '左侧导航可随时返回主界面或切换功能。',
      'home.browseStd': '按标准族浏览',
      'home.records': '{count} 条记录',
      'home.browseNote': '点击直接进入带筛选条件的对照表。',
      'home.preview': '数据预览',
      'home.viewAll': '查看全部 {total} 条 →',
      'home.tableFiber': '纤维成分',
      'home.tableMethod': '检测方法',
      'home.tableStd': '标准号',
      'home.footerData1': '数据来自本地',
      'home.footerData2': '，仅 {total} 条示例，用于验证数据模型与交互，',
      'home.footerDisclaimer': '不可作为检测或合规依据',
      'home.footerData3': '；引用标准请以标准原文为准。',
      'home.build': 'Go 标准库构建 · 零第三方依赖 · 默认监听 :8080',
      'home.aiReady': ' · AI 网关已配置',
      'home.aiMissing': ' · AI 网关未配置（问答面板会提示设置方法）',
      'query.skip': '跳到表格',
      'query.subtitle': '成分 · 检测方法 · 标准号 对照表',
      'query.hit': '命中',
      'query.ofTotal': '/ 共 {total} 条',
      'query.fiber': '纤维成分',
      'query.method': '检测方法',
      'query.std': '标准号',
      'query.keyword': '关键词',
      'query.all': '全部',
      'query.stdPlaceholder': '如 2910',
      'query.qPlaceholder': '成分、方法、标准名、备注',
      'query.apply': '筛选',
      'query.reset': '清除全部',
      'query.facetsAria': '标准族快捷筛选',
      'query.facets': '标准族',
      'query.noscript': '未启用 JavaScript：修改条件后点「筛选」提交，页面会整页刷新；排序与详情抽屉不可用。',
      'table.stdName': '标准名称',
      'table.note': '备注',
      'table.actions': '操作',
      'table.filterFiber': '只看含{name}的记录',
      'table.copyStd': '点击复制',
      'table.details': '详情',
      'table.viewDetails': '查看 {id} 详情',
      'query.emptyTitle': '没有匹配的记录',
      'query.emptyDefault': '当前条件没有交集。',
      'query.emptyNone': '表里没有数据。',
      'query.emptyConditions': '当前条件（{conditions}）没有交集。',
      'query.resetConditions': '清除全部条件',
      'filter.fiber': '成分',
      'filter.method': '方法',
      'filter.std': '标准号含',
      'filter.q': '关键词',
      'filter.remove': '去掉这个条件',
      'filter.scopeFiber': '成分={value}',
      'filter.scopeMethod': '方法={value}',
      'filter.scopeStd': '标准号含={value}',
      'filter.scopeQ': '关键词={value}',
      'scope.all': '依据全部 {total} 条记录',
      'scope.filtered': ' + 当前筛选（{filters}）',
      'status.retry': '刷新失败，点此重试',
      'drawer.title': '记录详情',
      'drawer.recordTitle': '{id} 记录详情',
      'drawer.close': '关闭',
      'drawer.fiber': '纤维成分',
      'drawer.method': '检测方法',
      'drawer.stdName': '标准名称',
      'drawer.std': '标准号（点击复制）',
      'drawer.note': '备注',
      'drawer.copyRow': '复制整条记录',
      'drawer.copiedRow': '已复制 {id} 整条记录',
      'toast.copied': '已复制 {value}',
      'toast.copyDone': '已复制',
      'toast.copyFailed': '复制失败，请手动选择',
      'toast.rowMissing': '当前结果里没有 {id}，先放宽筛选条件',
      'toast.filtered': '已按 {value} 筛选',
      'ai.title': 'AI 问答',
      'ai.clear': '清空',
      'ai.clearTitle': '清空对话',
      'ai.collapse': '收起',
      'ai.collapseTitle': '收起面板',
      'ai.expandTitle': '展开 AI 问答',
      'ai.suggestLabel': '试试这些',
      'ai.suggest1': '涤棉混纺怎么测',
      'ai.suggest1Question': '涤纶和棉的混纺用什么方法测？依据哪条标准？',
      'ai.suggest2': 'GB/T 2910 系列有哪些',
      'ai.suggest2Question': '哪些记录属于 GB/T 2910 系列？分别用什么方法？',
      'ai.suggest3': '丝毛混纺的 d 值',
      'ai.suggest3Question': '丝毛混纺的 d 值是多少？有什么注意事项？',
      'ai.placeholder': '就对照表提问…（Enter 发送）',
      'ai.inputTitle': 'Enter 发送，Shift+Enter 换行',
      'ai.send': '发送',
      'ai.stop': '停止',
      'ai.noteReady': '回答由模型生成，请以标准原文为准。',
      'ai.noteMissing': '未配置模型：设置 AI_BASE_URL / AI_API_KEY / AI_MODEL 后重启服务。',
      'ai.greeting': '只依据这张对照表回答，表里没有的信息我会直接说没有。可以问成分怎么定量、某条标准适用什么成分。',
      'ai.copy': '复制',
      'ai.retry': '重试',
      'ai.copiedAnswer': '已复制回答',
      'ai.generating': '生成中 {seconds} 秒',
      'ai.slow': '已生成 {seconds} 秒，模型较慢，可点「停止」',
      'ai.noContent': '（模型没有返回内容）',
      'ai.stopped': '（已停止）',
      'ai.error': '出错了：{message}',
      'ai.locate': '定位到 {id}',
      'ai.filterStd': '按这个标准号筛选'
    },
    en: {
      'app.title': 'Fiber Composition & Test Standards',
      'app.homeTitle': 'Home · Fiber Composition & Test Standards',
      'app.queryTitle': 'Reference Table · Fiber Composition & Test Standards',
      'language.switch': '切换到中文',
      'language.short': '中文',
      'nav.aria': 'Main navigation',
      'nav.functionalAria': 'Feature navigation',
      'nav.subtitle': 'Fiber & test standards',
      'nav.workspace': 'WORKSPACE',
      'nav.home': 'Home',
      'nav.table': 'Reference table',
      'nav.filter': 'Filters',
      'nav.std': 'Standard families',
      'nav.ai': 'AI Q&A',
      'nav.aiOn': 'Enabled',
      'nav.aiOff': 'Disabled',
      'nav.help': 'HELP',
      'nav.about': 'How to use',
      'nav.aboutShortcut': 'Press <kbd>/</kbd> or <kbd>Ctrl</kbd>+<kbd>K</kbd> to focus search. Click a fiber or standard number in the table to filter quickly.',
      'nav.aboutData': 'Data comes from <code>data.csv</code> and contains only {total} sample records. It is not a testing or compliance reference.',
      'nav.matches': 'Matches',
      'nav.total': '/ {total} total',
      'nav.note': 'Local CSV data · Go standard library, zero dependencies',
      'home.skip': 'Skip to main content',
      'home.eyebrow': 'FIBERDB · LOCAL DATA WORKSPACE',
      'home.title': 'Fiber Composition & Test Standards',
      'home.lead': 'Compare fiber composition, test methods and standard numbers in one table. Filter records, browse by standard family, or ask AI about the current data. All data comes from a local CSV file and requires no external service.',
      'home.openTable': 'Open reference table →',
      'home.askAi': 'Ask AI',
      'home.overviewAria': 'Data overview',
      'home.totalRecords': 'Total records',
      'home.sampleRecords': 'sample records',
      'home.fibers': 'Fiber components',
      'home.fiberTypes': 'original components',
      'home.methods': 'Test methods',
      'home.methodTypes': 'original method entries',
      'home.stdFamilies': 'Standard families',
      'home.stdSeries': 'standard series',
      'home.start': 'Get started',
      'home.start1': '① Browse the full reference table',
      'home.start1Sub': 'Filter · Sort · Details',
      'home.start2': '② Filter by criteria',
      'home.start2Sub': 'Fiber / Method / Standard / Keyword',
      'home.start3': '③ AI Q&A',
      'home.start3Sub': 'Ask about the current data',
      'home.navNote': 'Use the left navigation to return home or switch features at any time.',
      'home.browseStd': 'Browse by standard family',
      'home.records': '{count} records',
      'home.browseNote': 'Open the reference table with this filter applied.',
      'home.preview': 'Data preview',
      'home.viewAll': 'View all {total} records →',
      'home.tableFiber': 'Fiber composition',
      'home.tableMethod': 'Test method',
      'home.tableStd': 'Standard number',
      'home.footerData1': 'Data comes from the local',
      'home.footerData2': 'file and contains only {total} sample records for validating the data model and interactions. ',
      'home.footerDisclaimer': 'It must not be used as a testing or compliance reference.',
      'home.footerData3': ' Refer to the original standard text when citing a standard.',
      'home.build': 'Built with the Go standard library · Zero third-party dependencies · Default port :8080',
      'home.aiReady': ' · AI gateway configured',
      'home.aiMissing': ' · AI gateway not configured (the Q&A panel explains how to set it up)',
      'query.skip': 'Skip to table',
      'query.subtitle': 'Composition · Test method · Standard number reference',
      'query.hit': 'Matches',
      'query.ofTotal': '/ {total} total',
      'query.fiber': 'Fiber composition',
      'query.method': 'Test method',
      'query.std': 'Standard number',
      'query.keyword': 'Keyword',
      'query.all': 'All',
      'query.stdPlaceholder': 'e.g. 2910',
      'query.qPlaceholder': 'Fiber, method, standard name, notes',
      'query.apply': 'Apply',
      'query.reset': 'Clear all',
      'query.facetsAria': 'Quick standard-family filters',
      'query.facets': 'Standard families',
      'query.noscript': 'JavaScript is disabled. Change the criteria and click “Apply” to reload the page. Sorting and the details drawer are unavailable.',
      'table.stdName': 'Standard name',
      'table.note': 'Notes',
      'table.actions': 'Actions',
      'table.filterFiber': 'Show only records containing {name}',
      'table.copyStd': 'Click to copy',
      'table.details': 'Details',
      'table.viewDetails': 'View details for {id}',
      'query.emptyTitle': 'No matching records',
      'query.emptyDefault': 'No records match the current criteria.',
      'query.emptyNone': 'The table contains no data.',
      'query.emptyConditions': 'No records match the current criteria ({conditions}).',
      'query.resetConditions': 'Clear all criteria',
      'filter.fiber': 'Fiber',
      'filter.method': 'Method',
      'filter.std': 'Standard contains',
      'filter.q': 'Keyword',
      'filter.remove': 'Remove this criterion',
      'filter.scopeFiber': 'Fiber={value}',
      'filter.scopeMethod': 'Method={value}',
      'filter.scopeStd': 'Standard contains={value}',
      'filter.scopeQ': 'Keyword={value}',
      'scope.all': 'Based on all {total} records',
      'scope.filtered': ' + current filters ({filters})',
      'status.retry': 'Refresh failed. Click to retry.',
      'drawer.title': 'Record details',
      'drawer.recordTitle': 'Details for {id}',
      'drawer.close': 'Close',
      'drawer.fiber': 'Fiber composition',
      'drawer.method': 'Test method',
      'drawer.stdName': 'Standard name',
      'drawer.std': 'Standard number (click to copy)',
      'drawer.note': 'Notes',
      'drawer.copyRow': 'Copy entire record',
      'drawer.copiedRow': 'Copied entire record {id}',
      'toast.copied': 'Copied {value}',
      'toast.copyDone': 'Copied',
      'toast.copyFailed': 'Copy failed. Please select the text manually.',
      'toast.rowMissing': '{id} is not in the current results. Broaden the filters first.',
      'toast.filtered': 'Filtered by {value}',
      'ai.title': 'AI Q&A',
      'ai.clear': 'Clear',
      'ai.clearTitle': 'Clear conversation',
      'ai.collapse': 'Collapse',
      'ai.collapseTitle': 'Collapse panel',
      'ai.expandTitle': 'Expand AI Q&A',
      'ai.suggestLabel': 'Try asking',
      'ai.suggest1': 'How to test polyester-cotton blends',
      'ai.suggest1Question': 'Which method is used to test polyester and cotton blends, and under which standard?',
      'ai.suggest2': 'What is in the GB/T 2910 series?',
      'ai.suggest2Question': 'Which records belong to the GB/T 2910 series, and which methods do they use?',
      'ai.suggest3': 'The d-value for wool-silk blends',
      'ai.suggest3Question': 'What is the d-value for wool-silk blends, and what precautions should be taken?',
      'ai.placeholder': 'Ask about the table… (Enter to send)',
      'ai.inputTitle': 'Enter to send, Shift+Enter for a new line',
      'ai.send': 'Send',
      'ai.stop': 'Stop',
      'ai.noteReady': 'Answers are model-generated. Refer to the original standard text.',
      'ai.noteMissing': 'No model configured. Set AI_BASE_URL / AI_API_KEY / AI_MODEL and restart the service.',
      'ai.greeting': 'I answer only from this reference table and will say when information is unavailable. Ask about component quantification or which fibers a standard applies to.',
      'ai.copy': 'Copy',
      'ai.retry': 'Retry',
      'ai.copiedAnswer': 'Answer copied',
      'ai.generating': 'Generating · {seconds}s',
      'ai.slow': 'Generated for {seconds}s. The model is slow; click “Stop” if needed.',
      'ai.noContent': '(The model returned no content)',
      'ai.stopped': '(Stopped)',
      'ai.error': 'Error: {message}',
      'ai.locate': 'Locate {id}',
      'ai.filterStd': 'Filter by this standard number'
    }
  };

  var lang = 'zh';
  var requested = new URLSearchParams(location.search).get('lang');
  if (requested === 'zh' || requested === 'en') {
    lang = requested;
  } else {
    try {
      var saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'zh' || saved === 'en') lang = saved;
    } catch (e) {}
  }

  function format(text, params) {
    return String(text).replace(/\{(\w+)\}/g, function (match, key) {
      return params && params[key] != null ? String(params[key]) : match;
    });
  }

  function t(key, params) {
    var table = messages[lang] || messages.zh;
    return format(table[key] != null ? table[key] : (messages.zh[key] || key), params);
  }

  function paramsFor(node) {
    var params = {};
    ['count', 'total', 'name', 'id', 'value'].forEach(function (key) {
      var value = node.getAttribute('data-i18n-' + key);
      if (value != null) params[key] = value;
    });
    return params;
  }

  function apply() {
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
    document.title = t(document.body.getAttribute('data-page') === 'home' ? 'app.homeTitle' :
      (document.body.getAttribute('data-page') === 'query' ? 'app.queryTitle' : 'app.title'));

    document.querySelectorAll('[data-i18n]').forEach(function (node) {
      var key = node.getAttribute('data-i18n');
      var text = t(key, paramsFor(node));
      if (node.getAttribute('data-i18n-html') === 'true') node.innerHTML = text;
      else node.textContent = text;
    });

    var attrs = ['placeholder', 'title', 'aria', 'label', 'q'];
    attrs.forEach(function (attr) {
      document.querySelectorAll('[data-i18n-' + attr + ']').forEach(function (node) {
        var value = t(node.getAttribute('data-i18n-' + attr), paramsFor(node));
        node.setAttribute(attr === 'aria' ? 'aria-label' : (attr === 'label' ? 'data-label' : attr), value);
      });
    });

    document.querySelectorAll('.lang-toggle').forEach(function (button) {
      button.textContent = t('language.short');
      button.title = t('language.switch');
      button.setAttribute('aria-label', t('language.switch'));
    });
    window.dispatchEvent(new CustomEvent('fiberdb:language', { detail: { lang: lang } }));
  }

  function setLanguage(next) {
    lang = next === 'en' ? 'en' : 'zh';
    try { localStorage.setItem(STORAGE_KEY, lang); } catch (e) {}
    apply();
  }

  function init() {
    var brand = document.querySelector('.sidebar-brand');
    if (brand && !document.getElementById('language-toggle')) {
      var button = document.createElement('button');
      button.type = 'button';
      button.id = 'language-toggle';
      button.className = 'lang-toggle';
      brand.appendChild(button);
      button.addEventListener('click', function () { setLanguage(lang === 'zh' ? 'en' : 'zh'); });
    }
    apply();
  }

  window.FiberI18n = { t: t, apply: apply, setLanguage: setLanguage, getLanguage: function () { return lang; } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
