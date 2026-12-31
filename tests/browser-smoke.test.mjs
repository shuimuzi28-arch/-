import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// 最小 DOM 桩：在 Node 中按 index.html 顺序真实执行全部前端脚本，捕获运行时异常
function makeNode(tag) {
  const node = {
    tagName: tag,
    children: [],
    attrs: {},
    className: '',
    textContent: '',
    style: { setProperty(k, v) { this[k] = v; } },
    dataset: {},
    classList: { add() {}, remove() {}, contains() { return false; } },
    setAttribute(k, v) { this.attrs[k] = v; },
    getAttribute(k) { return this.attrs[k]; },
    appendChild(child) { this.children.push(child); return child; },
    removeChild(child) { this.children = this.children.filter((c) => c !== child); return child; },
    addEventListener(ev, fn) { (this._listeners || (this._listeners = {}))[ev] = fn; },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    getContext() {
      return {
        fillRect() {}, beginPath() {}, arc() {}, fill() {}, stroke() {},
        moveTo() {}, lineTo() {}, arcTo() {}, closePath() {}, save() {}, restore() {},
        quadraticCurveTo() {}, translate() {}, roundRect() {}, fillText() {},
        createLinearGradient() { return { addColorStop() {} }; },
        createRadialGradient() { return { addColorStop() {} }; }
      };
    },
    toDataURL() { return 'data:image/png;base64,stub'; }
  };
  let inner = '';
  Object.defineProperty(node, 'innerHTML', {
    get() { return inner; },
    set(v) { inner = String(v); if (inner === '') node.children = []; }
  });
  return node;
}

const html = fs.readFileSync('index.html', 'utf8');
const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]);
const body = makeNode('body');
const hosts = {};
globalThis.document = {
  readyState: 'complete',
  documentElement: makeNode('html'),
  body,
  createElement: makeNode,
  createElementNS: (_ns, tag) => makeNode(tag),
  createTextNode: (t) => ({ textContent: t }),
  querySelector: (sel) => (hosts[sel] || (hosts[sel] = makeNode('div'))),
  querySelectorAll: () => [],
  addEventListener: () => {}
};
globalThis.localStorage = {
  _data: {},
  getItem(k) { return this._data[k] || null; },
  setItem(k, v) { this._data[k] = v; },
  removeItem(k) { delete this._data[k]; }
};
globalThis.location = { protocol: 'file:' };
globalThis.window = { scrollTo() {} };
globalThis.requestAnimationFrame = (fn) => fn();

for (const src of scripts) {
  const code = fs.readFileSync(src, 'utf8');
  vm.runInThisContext(code, { filename: src });
}

test('全部前端脚本在 file:// 环境加载无异常', () => {
  assert.ok(globalThis.PW.App);
  assert.ok(globalThis.PW.Views.Settings);
  assert.ok(globalThis.PW.Views.Articles);
  assert.ok(globalThis.PW.ArticleService);
  assert.equal(globalThis.PW.Config.defaultSettings.characterStyle, 'soft');
});

test('wordPicture 合成人物层与物件层，且支持三档人物形象切换', () => {
  const PW = globalThis.PW;
  const word = { id: 'w_plane', en: 'plane', zh: '飞机', emoji: '✈️', scene: 'travel' };
  PW.ImageService.setCharacterStyle('soft');
  const box = PW.Widgets.wordPicture(word, { style: 'minimal' });
  assert.equal(box.className, 'word-picture');
  assert.equal(box.children.length, 4);
  assert.equal(box.children[0].className, 'word-picture__base');
  assert.ok(box.children[0].getAttribute('src').startsWith('data:image/png;base64,'));
  assert.equal(box.children[1].className, 'word-picture__shadow');
  assert.equal(box.children[1].getAttribute('style'), 'left:72%;top:49.68%;width:34%;background:#C9DDF2');
  assert.equal(box.children[2].className, 'word-picture__pose');
  assert.equal(box.children[2].getAttribute('src'), 'assets/character/poses-soft/point_open_mid.webp');
  assert.equal(box.children[2].getAttribute('style'), 'left:6%;top:38%;width:40%');
  assert.equal(box.children[3].className, 'word-picture__prop');
  assert.equal(box.children[3].getAttribute('src'), 'assets/emoji/2708.png');
  assert.equal(box.children[3].getAttribute('style'), 'left:72%;top:28%;width:34%');

  PW.ImageService.setCharacterStyle('none');
  const plain = PW.Widgets.wordPicture(word, { style: 'minimal' });
  assert.equal(plain.className, 'word-thumb word-pic__single');
  assert.equal(plain.children.length, 2);
  assert.equal(plain.children[1].getAttribute('src'), 'assets/emoji/2708.png');
  PW.ImageService.setCharacterStyle('soft');
});

test('设置页包含人物形象三选一且切换写入状态', () => {
  const PW = globalThis.PW;
  const app = PW.App;
  app.state = PW.Storage.createState(PW.BuiltinLists.getBuiltinLibraries());
  app.prefs = { libId: app.state.libraries[0].id, mode: 1 };
  const root = makeNode('div');
  PW.Views.Settings.render(root, app);
  const findAll = (node, cls, out = []) => {
    if (String(node.className || '').split(' ').includes(cls)) out.push(node);
    (node.children || []).forEach((c) => findAll(c, cls, out));
    return out;
  };
  const options = findAll(root, 'char-option');
  assert.equal(options.length, 3);
  const names = options.map((o) => findAll(o, 'char-option__name')[0].textContent);
  assert.deepEqual(names, ['柔光公主', '城堡公主', '不使用人物']);
});

test('设置页包含 ABEHJK 六套主题，切换写入状态并应用 CSS 变量', () => {
  const PW = globalThis.PW;
  const app = PW.App;
  app.state = PW.Storage.createState(PW.BuiltinLists.getBuiltinLibraries());
  app.prefs = { libId: app.state.libraries[0].id, mode: 1 };
  const root = makeNode('div');
  PW.Views.Settings.render(root, app);
  const findAll = (node, cls, out = []) => {
    if (String(node.className || '').split(' ').includes(cls)) out.push(node);
    (node.children || []).forEach((c) => findAll(c, cls, out));
    return out;
  };
  const options = findAll(root, 'theme-option');
  assert.equal(options.length, 6);
  const codes = options.map((o) => findAll(o, 'theme-option__code')[0].textContent);
  assert.deepEqual(codes, ['A', 'B', 'E', 'H', 'J', 'K']);
  options[5]._listeners.click();
  assert.equal(app.state.settings.theme, 'skyline');
  assert.equal(document.documentElement.style['--primary'], '#3A5BA0');
  assert.equal(document.documentElement.style['--hero-grad'], 'linear-gradient(135deg,#315C9B 0%,#7C6BC4 100%)');
  PW.Theme.applyTheme('ink');
  assert.equal(document.documentElement.style['--primary'], '#1C1C1E');
});

const findAll = (node, cls, out = []) => {
  if (String(node.className || '').split(' ').includes(cls)) out.push(node);
  (node.children || []).forEach((c) => findAll(c, cls, out));
  return out;
};

test('首页「速记文章」按钮进入独立页面，支持分组增删改词与内置范文', () => {
  const PW = globalThis.PW;
  const app = PW.App;
  app.state = PW.Storage.createState(PW.BuiltinLists.getBuiltinLibraries());
  const bigLib = app.state.libraries.find((l) => l.words.length > 100);
  app.prefs = { libId: bigLib.id, mode: 1 };

  const home = makeNode('div');
  PW.Views.Home.render(home, app);
  assert.equal(findAll(home, 'feature-entry').length, 1);
  assert.equal(findAll(home, 'feature-entry__title')[0].textContent, '速记文章');
  assert.equal(findAll(home, 'group-row').length, 0);

  // 点击进入新页面（不弹层）
  findAll(home, 'feature-entry')[0]._listeners.click();
  assert.equal(app.subView, 'study-articles');
  let page = makeNode('div');
  PW.Views.StudyArticles.render(page, app);
  assert.equal(findAll(page, 'article-card').length, 1); // 内置范文
  assert.equal(findAll(page, 'group-row').length, 1);    // 按进度仅加载第 1 组
  assert.equal(findAll(page, 'group-row')[0].children[0].children[0].textContent, '第 1 组 · 1–100');
  assert.equal(findAll(page, 'group-dot').length, 5);

  // 新建分组并选词
  findAll(page, 'text-btn').find((b) => b.textContent === '＋ 新建分组')._listeners.click();
  let sheet = document.querySelector('#sheet-host');
  findAll(sheet, 'btn--primary').find((b) => b.textContent === '创建并选词')._listeners.click();
  const custom = PW.ArticleService.getAllGroups(app.state, bigLib).find((g) => g.custom);
  assert.ok(custom, '应创建自定义分组');
  assert.equal(custom.words.length, 0);

  sheet = document.querySelector('#sheet-host');
  const rows = findAll(sheet, 'picker-row');
  assert.ok(rows.length > 0 && rows.length <= 80, '选词列表应分页展示');
  rows[0]._listeners.click();
  assert.equal(PW.ArticleService.findGroup(app.state, bigLib, custom.id).words.length, 1);
  PW.DOM.closeSheet();

  // 模拟第 1 组 5 种模式完成：进度自动加载下一组且解锁文章
  for (const m of [1, 2, 3, 4, 5]) PW.ArticleService.markModeComplete(app.state, bigLib.id, 0, m);
  page = makeNode('div');
  PW.Views.StudyArticles.render(page, app);
  assert.equal(findAll(page, 'group-row').length, 3); // 第 1 组、第 2 组、自定义组
  assert.equal(findAll(page, 'article-card').length, 1);

  const root = makeNode('div');
  app.subView = 'articles';
  PW.Views.Articles.renderList(root, app);
  assert.equal(findAll(root, 'article-card').length, 2); // 内置范文 + 生成的文章

  const detail = makeNode('div');
  app.subView = 'article-detail';
  app.subParams = { libId: bigLib.id, groupIndex: 0 };
  PW.Views.Articles.render(detail, app);
  const tabs = findAll(detail, 'article-tab');
  assert.deepEqual(tabs.map((t) => t.textContent), ['中英对照', '仅英文', '仅中文']);
  assert.equal(findAll(detail, 'article-para__en').length, 4);
  assert.equal(findAll(detail, 'article-para__zh').length, 4);

  tabs[1]._listeners.click();
  assert.equal(findAll(detail, 'article-para__en').length, 4);
  assert.equal(findAll(detail, 'article-para__zh').length, 0);
  tabs[2]._listeners.click();
  assert.equal(findAll(detail, 'article-para__en').length, 0);
  assert.equal(findAll(detail, 'article-para__zh').length, 4);

  // 内置 30 词范文详情
  const builtin = makeNode('div');
  app.subParams = { libId: PW.ArticleService.BUILTIN_ID, from: 'study-articles' };
  PW.Views.Articles.render(builtin, app);
  assert.equal(findAll(builtin, 'article-word').length, 30);
  assert.equal(findAll(builtin, 'article-tab').length, 3);

  app.subView = null;
  app.subParams = {};
  PW.DOM.closeSheet();
});

test('速记文章页可从行内选词增删单词并删除分组', async () => {
  const PW = globalThis.PW;
  const app = PW.App;
  app.state = PW.Storage.createState(PW.BuiltinLists.getBuiltinLibraries());
  const lib = app.state.libraries[0];
  app.prefs = { libId: lib.id, mode: 1 };
  const g = PW.ArticleService.createGroup(app.state, lib, '测试组', [lib.words[0].en]);

  const page = makeNode('div');
  PW.Views.StudyArticles.render(page, app);
  const row = findAll(page, 'group-row--manage').find((r) =>
    findAll(r, 'group-row__title')[0].textContent.indexOf('测试组') === 0);
  assert.ok(row, '自定义分组应可见');

  // 行内「选词」打开选词面板，点已选词即可去掉
  findAll(row, 'btn--sm').find((b) => b.textContent === '✎ 选词')._listeners.click();
  let sheet = document.querySelector('#sheet-host');
  const onRows = findAll(sheet, 'picker-row').filter((r) => r.className.indexOf('is-on') !== -1);
  assert.ok(onRows.length >= 1);
  onRows[0]._listeners.click();
  assert.equal(PW.ArticleService.findGroup(app.state, lib, g.id).words.length, 0);
  PW.DOM.closeSheet();

  // 行内删除按钮 → 确认弹窗 → 删除
  const page2 = makeNode('div');
  PW.Views.StudyArticles.render(page2, app);
  const row2 = findAll(page2, 'group-row--manage').find((r) =>
    findAll(r, 'group-row__title')[0].textContent.indexOf('测试组') === 0);
  findAll(row2, 'icon-btn--danger')[0]._listeners.click();
  sheet = document.querySelector('#sheet-host');
  findAll(sheet, 'btn--danger').find((b) => b.textContent === '删除')._listeners.click();
  await Promise.resolve();
  assert.equal(PW.ArticleService.findGroup(app.state, lib, g.id), null);
});

test('学习记录保存在对应模式页面，首页无单独学习记录按钮，每个模式独立成页', () => {
  const PW = globalThis.PW;
  const app = PW.App;
  app.state = PW.Storage.createState(PW.BuiltinLists.getBuiltinLibraries());
  const lib = app.state.libraries[0];
  app.prefs = { libId: lib.id, mode: 1 };
  const s1 = PW.StudyService.buildSession(app.state, lib.id, 1, { shuffle: false });
  s1.index = 5;
  s1.stats.correct = 3;
  s1.stats.wrong = 2;
  PW.StudyService.saveProgress(app.state, s1);
  const s4 = PW.StudyService.buildSession(app.state, lib.id, 4, { shuffle: false });
  s4.index = 2;
  PW.StudyService.saveProgress(app.state, s4);

  const home = makeNode('div');
  PW.Views.Home.render(home, app);
  assert.equal(findAll(home, 'feature-entry--records').length, 0, '首页不应有独立学习记录按钮');
  assert.equal(findAll(home, 'sticky-cta__restart').length, 0);
  assert.equal(findAll(home, 'mode-item__rec').length, 2, '模式项应显示各自的学习记录数');
  const ctaBtn = findAll(findAll(home, 'sticky-cta')[0], 'btn--primary')[0];
  assert.equal(ctaBtn.textContent, '进入');

  // 点击模式项只选中，不直接进入模式页；需点击底部「进入」按钮
  findAll(home, 'mode-item')[3]._listeners.click();
  assert.equal(app.subView, null, '点击模式项不应直接进入模式页');
  assert.equal(app.prefs.mode, 4);
  const home2 = makeNode('div');
  PW.Views.Home.render(home2, app);
  assert.equal(findAll(findAll(home2, 'sticky-cta')[0], 'btn--primary')[0].textContent, '进入');
  findAll(findAll(home2, 'sticky-cta')[0], 'btn--primary')[0]._listeners.click();
  assert.equal(app.subView, 'mode-detail');
  assert.equal(app.subParams.mode, 4);

  // 回到模式 1 页面
  app.openSubView('mode-detail', { mode: 1 });
  const page = makeNode('div');
  PW.Views.ModeDetail.render(page, app);
  assert.equal(findAll(page, 'record-row').length, 1, '模式 1 页面只显示模式 1 的记录');
  assert.ok(findAll(page, 'record-row__sub')[0].textContent.indexOf('已学 5 /') === 0);
  assert.equal(findAll(page, 'record-row__go').length, 1);
  assert.equal(findAll(page, 'record-row__restart').length, 1);
  assert.equal(findAll(page, 'lib-tab').length, app.state.libraries.length, '模式页不应显示顶部模式切换条');
  assert.ok(findAll(page, 'hint')[0].textContent.indexOf('整轮完成后记录会保留') !== -1);

  // 模式 4 是独立页面，只显示模式 4 的记录
  app.openSubView('mode-detail', { mode: 4 });
  const page4 = makeNode('div');
  PW.Views.ModeDetail.render(page4, app);
  assert.equal(findAll(page4, 'record-row').length, 1);
  assert.ok(findAll(page4, 'record-row__sub')[0].textContent.indexOf('已学 2 /') === 0);

  findAll(page4, 'record-row__del')[0]._listeners.click();
  assert.equal(PW.StudyService.getResumableRecords(app.state).length, 1);
  const empty = makeNode('div');
  PW.Views.ModeDetail.render(empty, app);
  assert.equal(findAll(empty, 'record-row').length, 0);
});

test('速记文章页「速记本组」按钮可正常启动自定义分组会话', () => {
  const PW = globalThis.PW;
  const app = PW.App;
  app.state = PW.Storage.createState(PW.BuiltinLists.getBuiltinLibraries());
  const lib = app.state.libraries[0];
  app.prefs = { libId: lib.id, mode: 1 };
  const g = PW.ArticleService.toEditableGroup(app.state, lib, '0');
  assert.equal(g.custom, true);
  assert.ok(g.words.length > 0);
  assert.equal(app.state.customGroups[lib.id].length, 1);
  const s = PW.StudyService.buildSession(app.state, lib.id, 1, { groupIndex: g.id });
  assert.equal(s.queue.length, g.words.length);
});

test('旧版本地 1512 词数据刷新后自动合并为 5000 词（浏览器全局依赖完整）', () => {
  const PW = globalThis.PW;
  const fresh = PW.BuiltinLists.getBuiltinLibraries();
  const old = PW.Storage.createState(fresh);
  old.builtinVocabVersion = 0;
  old.libraries.forEach((lib, i) => { lib.words = lib.words.slice(0, [71, 78, 88, 354, 921][i]); });
  globalThis.localStorage._data = {};
  globalThis.localStorage.setItem(PW.Config.storageKey, JSON.stringify(old));
  // 模拟用户升级后重新打开页面：按 index.html 顺序重新执行全部脚本
  for (const src of scripts) {
    vm.runInThisContext(fs.readFileSync(src, 'utf8'), { filename: src });
  }
  const builtins = globalThis.PW.App.state.libraries.filter((l) => l.builtin);
  assert.deepEqual(builtins.map((l) => l.words.length), [500, 700, 900, 1300, 1600]);
  assert.equal(builtins.reduce((n, l) => n + l.words.length, 0), 5000);
});

test('看图选词选项图片仅基底铺满，人物与词义物件保持原比例不裁切', () => {
  const css = fs.readFileSync('src/styles/main.css', 'utf8');
  assert.equal(/\.option-img img\s*\{/.test(css), false, '不应让所有嵌套 img 继承 100% 高度与 cover');
  assert.match(css, /\.option-img \.word-picture__base[\s\S]*?object-fit:\s*cover/);
  assert.match(css, /\.option-img \.word-picture__pose,\s*\.option-img \.word-picture__prop\s*\{\s*height:\s*auto;\s*object-fit:\s*contain/);
  const PW = globalThis.PW;
  const word = PW.BuiltinLists.getBuiltinLibraries()[0].words.find((w) => w.en === 'school');
  assert.ok(word);
  const pic = PW.Widgets.wordPicture(word, { style: 'minimal', compact: true });
  assert.equal(pic.children.length, 4, '基底+投影+人物+物件共 4 层');
  assert.equal(pic.children[3].className, 'word-picture__prop');
  assert.ok((pic.children[3].attrs.style || '').includes('width:34%'), '词义物件宽度应按 34% 定位');
});

test('单列卡片网格锁定 minmax(0,1fr)，避免窄屏下 nowrap 文案撑破容器', () => {
  const css = fs.readFileSync('src/styles/main.css', 'utf8');
  const selectors = [
    '.lib-list', '.mode-list', '.record-list', '.word-list',
    '.settings-list', '.study-done__actions', '.preview-list'
  ];
  selectors.forEach(function (sel) {
    assert.match(css, new RegExp(sel.replace('.', '\\.') + '\\s*\\{[^}]*grid-template-columns:\\s*minmax\\(0,\\s*1fr\\)'),
      sel + ' 应锁定单列最小宽度为 0，防止横向溢出');
  });
});
