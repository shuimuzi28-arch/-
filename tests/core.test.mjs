import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire(import.meta.url);
const Config = require('../src/config.js');
const Errors = require('../src/errors.js');
const Id = require('../src/utils/id.js');
const Storage = require('../src/utils/storage.js');
const Theme = require('../src/utils/theme.js');
const BuiltinLists = require('../src/data/builtin-lists.js');
const SemanticMap = require('../src/data/semantic-map.js');
const VocabExtra = require('../src/data/vocab-extra.js');
const PoseCatalog = require('../src/data/pose-catalog.js');
const ImageService = require('../src/services/image-service.js');
const LibraryService = require('../src/services/library-service.js');
const MistakeService = require('../src/services/mistake-service.js');
const StudyService = require('../src/services/study-service.js');
const ArticleService = require('../src/services/article-service.js');

function makeState() {
  return Storage.createState(BuiltinLists.getBuiltinLibraries());
}

test('内置词库完整且无重复、场景合法', () => {
  const libs = BuiltinLists.getBuiltinLibraries();
  assert.equal(libs.length, 5);
  const scenes = new Set(Config.sceneNames);
  let total = 0;
  libs.forEach((lib) => {
    const seen = new Set();
    assert.ok(lib.words.length >= 50, lib.name + ' 词量过少');
    lib.words.forEach((w) => {
      assert.match(w.en, /^[A-Za-z][A-Za-z\s'’-]*$/, '非法英文：' + w.en);
      assert.ok(w.zh && !/[\u4e00-\u9fa5]/.test(w.en), '释义异常：' + w.en);
      assert.ok(w.emoji, '缺少图像：' + w.en);
      assert.ok(scenes.has(w.scene), '未知场景：' + w.scene);
      assert.ok(!seen.has(w.en.toLowerCase()), '词库内重复：' + lib.name + '/' + w.en);
      seen.add(w.en.toLowerCase());
    });
    total += lib.words.length;
  });
  assert.ok(total >= 1000, '内置词量应超过 1000');
});

test('导入解析支持 CSV / TXT / JSON 并自动去重、自动配图', () => {
  const csv = 'word,中文,音标\napple,苹果,/ˈæpl/\nApple,苹果,/ˈæpl/\nbrave,勇敢的\n123invalid,无效\n';
  const r1 = LibraryService.parseImport(csv, 'demo.csv');
  assert.equal(r1.words.length, 2);
  assert.equal(r1.words[0].en, 'apple');
  assert.equal(r1.words[0].emoji, '🍎');
  assert.equal(r1.words[0].scene, 'food');
  assert.equal(r1.words[1].emoji, '🦁');
  assert.equal(r1.skipped.length, 1);

  const txt = 'ocean 海洋\nhappy\t开心的\nbook - 书\n';
  const r2 = LibraryService.parseImport(txt, 'words.txt');
  assert.equal(r2.words.length, 3);
  assert.equal(r2.words[0].emoji, '🌊');
  assert.equal(r2.words[1].emoji, '😊');
  assert.equal(r2.words[2].emoji, '📖');

  const json = JSON.stringify([{ word: 'teacher', meaning: '老师' }, { en: 'rain', zh: '雨' }]);
  const r3 = LibraryService.parseImport(json, 'list.json');
  assert.equal(r3.words.length, 2);
  assert.equal(r3.words[0].emoji, '👩‍🏫');
  assert.equal(r3.words[1].emoji, '🌧️');

  assert.throws(() => LibraryService.parseImport('   ', 'x.txt'), Errors.ValidationError);
  assert.throws(() => LibraryService.parseImport('123 456', 'x.txt'), Errors.ValidationError);
});

test('语义映射命中中文与英文关键词', () => {
  assert.equal(SemanticMap.mapWord('apple', '苹果').emoji, '🍎');
  assert.equal(SemanticMap.mapWord('xylophone', '漂亮的花园').emoji, '🌺');
  assert.equal(SemanticMap.mapWord('qqqzzz', '阿巴阿巴').matched, false);
  // 扩充词表具体词不得落入默认书本/星星兜底
  assert.equal(SemanticMap.mapWord('outer', '外面的').emoji, '🚪');
  assert.equal(SemanticMap.mapWord('folk', '民族').emoji, '👥');
  assert.equal(SemanticMap.mapWord('ox', '牛').emoji, '🐂');
  assert.equal(SemanticMap.mapWord('rough', '粗糙的').emoji, '🪨');
  assert.equal(SemanticMap.mapWord('gram', '克').emoji, '⚖️');
  assert.equal(SemanticMap.mapWord('garlic', '大蒜').emoji, '🧄');
  assert.equal(SemanticMap.mapWord('jewel', '宝石').emoji, '💎');
});

test('修改词库自动去重且可重复学习', () => {
  const state = makeState();
  const a = { id: 'w1', en: 'Apple', zh: '苹果', emoji: '🍎', scene: 'food' };
  const b = { id: 'w2', en: 'apple', zh: '苹果', emoji: '🍎', scene: 'food' };
  const c = { id: 'w3', en: 'brave', zh: '勇敢的', emoji: '🦁', scene: 'emotion' };
  const r1 = MistakeService.addMistake(state, a, '词库A', 'wrong');
  const r2 = MistakeService.addMistake(state, b, '词库B', 'timeout');
  const r3 = MistakeService.addMistake(state, c, '词库A', 'wrong');
  assert.equal(r1.added, true);
  assert.equal(r2.added, false);
  assert.equal(state.mistakes.length, 2);
  assert.equal(r1.entry.wrongCount, 2);
  assert.equal(r2.entry.id, r1.entry.id);
  assert.equal(r3.added, true);
  assert.equal(MistakeService.hasDuplicates(state), false);
  assert.equal(MistakeService.removeByWord(state, a), true);
  assert.equal(state.mistakes.length, 1);
});

test('修改词库词条可编辑、同步 id 并防重', () => {
  const state = makeState();
  const added = MistakeService.addMistake(state, { id: 'w1', en: 'Apple', zh: '苹果', emoji: '🍎', scene: 'food' }, '词库A', 'wrong');
  MistakeService.addMistake(state, { id: 'w2', en: 'brave', zh: '勇敢的', emoji: '🦁', scene: 'emotion' }, '词库A', 'wrong');
  const appleId = added.entry.id;
  const ok = MistakeService.editMistake(state, appleId, { en: 'Ocean', zh: '海洋', emoji: '🌊', scene: 'nature' });
  assert.equal(ok.ok, true);
  assert.equal(ok.entry.en, 'Ocean');
  assert.equal(ok.entry.id, MistakeService.mistakeId({ en: 'Ocean' }));
  assert.equal(MistakeService.hasDuplicates(state), false);
  const dup = MistakeService.editMistake(state, ok.entry.id, { en: 'brave' });
  assert.equal(dup.ok, false);
  assert.equal(MistakeService.removeMistake(state, ok.entry.id), true);
  assert.equal(state.mistakes.length, 1);
});

test('速记会话 5 种模式与干扰项生成正确', () => {
  const state = makeState();
  const libId = state.libraries[0].id;
  for (let mode = 1; mode <= 5; mode += 1) {
    const session = StudyService.buildSession(state, libId, mode, { shuffle: false, countdown: 3 });
    const enSet = new Set(session.queue.map((i) => Id.normalizeWord(i.word.en)));
    assert.equal(enSet.size, session.queue.length, '会话内单词重复');
    if (mode <= 3) {
      assert.equal(session.queue[0].options, null);
    } else {
      session.queue.forEach((item) => {
        assert.equal(item.options.length, Config.quizOptionCount);
        assert.equal(item.options.filter((o) => o.correct).length, 1);
        const emojis = new Set(item.options.map((o) => o.word.emoji));
        const ens = new Set(item.options.map((o) => o.word.en));
        assert.equal(emojis.size, 4, '选项图片重复');
        assert.equal(ens.size, 4, '选项单词重复');
      });
    }
  }
});

test('答题结果会写入修改词库与统计', () => {
  const state = makeState();
  const session = StudyService.buildSession(state, state.libraries[0].id, 4);
  const first = session.queue[0];
  StudyService.recordResult(state, session, first, 'wrong');
  assert.equal(state.mistakes.length, 1);
  assert.equal(state.mistakes[0].en, first.word.en);
  assert.equal(session.stats.wrong, 1);
  assert.equal(session.stats.newMistakes, 1);
  assert.equal(state.stats.studied, 1);

  const retry = StudyService.buildSession(state, Config.mistakeLibraryId, 5);
  assert.equal(retry.queue.length, 1);
  assert.equal(retry.queue[0].word.en, first.word.en);
  state.settings.removeOnCorrect = true;
  StudyService.recordResult(state, retry, retry.queue[0], 'correct');
  assert.equal(state.mistakes.length, 0);
});

test('3 秒超时门禁：五种模式超时均进修改词库，通过后才移除', () => {
  const state = makeState();
  assert.equal(Config.defaultSettings.countdown, 3);
  assert.equal(Config.defaultSettings.removeOnCorrect, true);
  const libId = state.libraries[0].id;
  for (let mode = 1; mode <= 5; mode += 1) {
    const s = StudyService.buildSession(state, libId, mode, { shuffle: false });
    const item = s.queue[0];
    StudyService.recordResult(state, s, item, 'timeout');
    assert.equal(state.mistakes.length, 1, '模式 ' + mode + ' 超时未收录');
    assert.equal(state.mistakes[0].en, item.word.en);
    assert.equal(state.mistakes[0].lastReason, 'timeout');
    const retry = StudyService.buildSession(state, Config.mistakeLibraryId, mode, { shuffle: false });
    // 再次超时：仍在错词库，累计错次
    StudyService.recordResult(state, retry, retry.queue[0], 'timeout');
    assert.equal(state.mistakes.length, 1, '模式 ' + mode + ' 超时后仍应留在错词库');
    assert.equal(state.mistakes[0].wrongCount, 2);
    // 通过：移出错词库
    StudyService.recordResult(state, retry, retry.queue[0], 'correct');
    assert.equal(state.mistakes.length, 0, '模式 ' + mode + ' 通过后未移出错词库');
  }
});

test('学习记录自动保存与断点续学：恢复词序、位置、统计与已通过词', () => {
  const state = makeState();
  const libId = state.libraries[0].id;
  const session = StudyService.buildSession(state, libId, 4, { shuffle: false });
  session.index = 3;
  session.stats.correct = 2;
  session.stats.wrong = 1;
  session.passedKeys = [Id.normalizeWord(session.queue[0].word.en)];
  session.coveredKeys = session.queue.slice(0, 4).map((i) => Id.normalizeWord(i.word.en));
  StudyService.saveProgress(state, session);
  const key = StudyService.recordKey(libId, 4, null);
  assert.equal(StudyService.getResumableRecords(state).length, 1);

  const restored = StudyService.restoreSession(state, key);
  assert.ok(restored.resumed);
  assert.equal(restored.index, 3);
  assert.equal(restored.queue.length, session.queue.length);
  assert.deepEqual(restored.queue.map((i) => i.word.en), session.queue.map((i) => i.word.en));
  assert.equal(restored.stats.correct, 2);
  assert.equal(restored.stats.wrong, 1);
  assert.deepEqual(restored.passedKeys, session.passedKeys);
  assert.equal(restored.queue[0].options.length, Config.quizOptionCount);

  // 词库删词后恢复仍保持位置对齐，不漏词不错位
  const dropped = session.queue[0].word.en;
  state.libraries[0].words = state.libraries[0].words.filter((w) => w.en !== dropped);
  const afterDelete = StudyService.restoreSession(state, key);
  assert.equal(afterDelete.index, 2);
  assert.equal(afterDelete.queue.length, session.queue.length - 1);

  StudyService.clearProgress(state, key);
  assert.equal(StudyService.getResumableRecords(state).length, 0);
  assert.equal(StudyService.restoreSession(state, key), null);
});

test('学习记录随 localStorage 持久化，重新加载后仍可续学', () => {
  const prev = globalThis.localStorage;
  const store = {};
  globalThis.localStorage = {
    getItem(k) { return store[k] || null; },
    setItem(k, v) { store[k] = v; },
    removeItem(k) { delete store[k]; }
  };
  try {
    const state = makeState();
    const libId = state.libraries[0].id;
    const session = StudyService.buildSession(state, libId, 1, { shuffle: false });
    session.index = 2;
    StudyService.saveProgress(state, session);
    Storage.save(state);
    const loaded = Storage.load();
    const key = StudyService.recordKey(libId, 1, null);
    assert.equal(loaded.studyRecords[key].index, 2);
    assert.equal(StudyService.getResumableRecords(loaded).length, 1);
    assert.equal(StudyService.restoreSession(loaded, key).index, 2);
  } finally {
    globalThis.localStorage = prev;
  }
});

test('54 组姿势素材齐全且与全量内置词映射一致', () => {
  assert.equal(PoseCatalog.COMBOS.length, 54);
  assert.equal(new Set(PoseCatalog.COMBOS).size, 54);
  const dir = path.resolve('assets/character/poses-soft');
  for (const id of PoseCatalog.COMBOS) {
    const file = path.join(dir, id + '.webp');
    assert.ok(fs.existsSync(file), '缺失姿势素材：' + id + '.webp');
    assert.ok(fs.statSync(file).size > 5000, '素材异常过小：' + id);
  }
  const libs = BuiltinLists.getBuiltinLibraries();
  let total = 0;
  for (const lib of libs) {
    for (const w of lib.words) {
      const m = SemanticMap.mapWord(w.en, w.zh);
      const p = PoseCatalog.selectPose({ en: w.en, zh: w.zh, scene: m.scene });
      assert.ok(PoseCatalog.hasCombo(p.comboId), '未知组合：' + p.comboId);
      assert.ok(PoseCatalog.LAYOUTS[p.layout], '未知构图：' + p.layout);
      total += 1;
    }
  }
  assert.ok(total >= 1500, '内置词库数量异常：' + total);

  const plane = PoseCatalog.selectPose(Object.assign({ en: 'plane', zh: '飞机' }, SemanticMap.mapWord('plane', '飞机')));
  assert.equal(plane.comboId, 'point_open_mid');
  assert.equal(plane.layout, 'guide');
  assert.equal(plane.layoutCfg.propSize, 0.34);
  assert.equal(plane.layoutCfg.pw, 0.40);

  const book = PoseCatalog.selectPose(Object.assign({ en: 'book', zh: '书' }, SemanticMap.mapWord('book', '书')));
  assert.equal(book.comboId, 'hold_smile_mid');
  assert.equal(book.layout, 'interact');

  ImageService.setCharacterStyle('none');
  assert.equal(ImageService.getPose({ en: 'plane', zh: '飞机', scene: 'travel' }).enabled, false);
  ImageService.setCharacterStyle('soft');
  const pose = ImageService.getPose({ en: 'plane', zh: '飞机', scene: 'travel' });
  assert.equal(pose.enabled, true);
  assert.equal(pose.src, 'assets/character/poses-soft/point_open_mid.webp');
});

test('四套构图模板中人物与词义物件零重叠且不裁脚', () => {
  // 人物素材宽高比 2:3（512x768），DOM 以宽度百分比定位，故实际高度 = pw * 1.5
  const ratio = 1.5;
  for (const [id, L] of Object.entries(PoseCatalog.LAYOUTS)) {
    const person = { x0: L.px, y0: L.py, x1: L.px + L.pw, y1: L.py + L.pw * ratio };
    const half = L.propSize / 2;
    const prop = { x0: L.propX - half, y0: L.propY - half, x1: L.propX + half, y1: L.propY + half };
    const ox = Math.max(0, Math.min(person.x1, prop.x1) - Math.max(person.x0, prop.x0));
    const oy = Math.max(0, Math.min(person.y1, prop.y1) - Math.max(person.y0, prop.y0));
    assert.equal(ox * oy, 0, '构图 ' + id + ' 人物遮挡了词义物件');
    assert.ok(person.y1 <= 1.0001, '构图 ' + id + ' 人物底部被裁切');
  }
  // 回归：全部内置词均保留可见词义物件，且人物与物件零重叠
  for (const lib of BuiltinLists.getBuiltinLibraries()) {
    for (const w of lib.words) {
      const p = PoseCatalog.selectPose(Object.assign({ en: w.en, zh: w.zh }, SemanticMap.mapWord(w.en, w.zh)));
      assert.ok(p.layoutCfg.propSize >= 0.34, w.en + ' 的词义物件不可被遮挡或省略');
      const L = p.layoutCfg;
      if (L.pw > 0) {
        const person = { x0: L.px, y0: L.py, x1: L.px + L.pw, y1: L.py + L.pw * ratio };
        const half = L.propSize / 2;
        const prop = { x0: L.propX - half, y0: L.propY - half, x1: L.propX + half, y1: L.propY + half };
        const ox = Math.max(0, Math.min(person.x1, prop.x1) - Math.max(person.x0, prop.x0));
        const oy = Math.max(0, Math.min(person.y1, prop.y1) - Math.max(person.y0, prop.y0));
        assert.equal(ox * oy, 0, w.en + ' 的词义物件被人物遮挡');
      }
    }
  }
  // 回归：banana 不应被英文 ban 子串误判为「生气/演出式」而省略物件
  const banana = PoseCatalog.selectPose(Object.assign({ en: 'banana', zh: '香蕉' }, SemanticMap.mapWord('banana', '香蕉')));
  assert.equal(banana.layout, 'guide');
  assert.equal(banana.layoutCfg.propSize, 0.34);
});

test('六套主题 ABEHJK 配置完整且默认墨白极简', () => {
  const themes = Config.themes;
  assert.deepEqual(themes.map((t) => t.code), ['A', 'B', 'E', 'H', 'J', 'K']);
  assert.equal(Config.defaultSettings.theme, 'ink');
  const required = ['--bg', '--surface', '--surface-2', '--ink', '--ink-2', '--ink-3',
    '--primary', '--primary-soft', '--on-primary', '--border', '--radius', '--shadow',
    '--hero-bg', '--hero-ink', '--bg-grad', '--hero-grad'];
  for (const t of themes) {
    assert.equal(t.sw.length, 4, t.name + ' 色卡不完整');
    for (const k of required) {
      assert.ok(typeof t.vars[k] === 'string' && t.vars[k], t.name + ' 缺少变量 ' + k);
    }
  }
  assert.equal(Theme.getTheme('unknown').id, 'ink');
  assert.equal(Theme.getTheme('dawn').name, '玫瑰晨曦');
});

test('100 词分组切分正确且不足 100 词成最后一组', () => {
  assert.equal(ArticleService.GROUP_SIZE, 100);
  const libs = BuiltinLists.getBuiltinLibraries();
  const big = libs.find((l) => l.words.length > 100);
  assert.ok(big, '应有超过 100 词的内置词库');
  const groups = ArticleService.getGroups(big);
  assert.equal(groups.length, Math.ceil(big.words.length / 100));
  assert.equal(groups[0].words.length, 100);
  assert.deepEqual([groups[0].start, groups[0].end], [1, 100]);
  const last = groups[groups.length - 1];
  assert.equal(last.end, big.words.length);
  assert.equal(last.words.length, big.words.length - (groups.length - 1) * 100);
  const sum = groups.reduce((n, g) => n + g.words.length, 0);
  assert.equal(sum, big.words.length);
  for (const lib of libs) {
    assert.equal(ArticleService.getGroups(lib).reduce((n, g) => n + g.words.length, 0), lib.words.length);
  }
});

test('5 种模式全部完成后解锁英文文章，且中英对照、确定性一致', () => {
  const state = makeState();
  const lib = state.libraries.find((l) => l.words.length > 100);
  const group = ArticleService.getGroups(lib)[0];
  assert.equal(ArticleService.getProgress(state, lib.id, 0).done, false);

  for (const mode of [1, 2, 3, 4, 5]) {
    const res = ArticleService.markModeComplete(state, lib.id, 0, mode);
    assert.equal(res.unlocked, mode === 5, '只有第 5 个模式完成时解锁');
  }
  const progress = ArticleService.getProgress(state, lib.id, 0);
  assert.equal(progress.done, true);
  assert.deepEqual(progress.modes, [1, 2, 3, 4, 5]);
  assert.ok(progress.article);
  const a = progress.article;
  assert.equal(a.totalWords, 100);
  assert.ok(a.paragraphs.length >= 4);
  assert.equal(a.words.length, 14);
  const enText = a.titleEn + ' ' + a.paragraphs.map((p) => p.en).join(' ');
  const zhText = a.titleZh + ' ' + a.paragraphs.map((p) => p.zh).join(' ');
  assert.equal(/[\u4e00-\u9fa5]/.test(enText), false, '英文正文不应混入中文');
  assert.ok(/[\u4e00-\u9fa5]/.test(zhText), '中文译文应包含中文');
  for (const w of a.words) {
    assert.ok(enText.includes(w.en), '文章应包含组内代表词 ' + w.en);
    assert.ok(zhText.includes(w.zh), '中文译文应包含词义 ' + w.zh);
  }
  assert.equal(ArticleService.listArticles(state).length, 1);
  // 重复标记不会重复生成
  assert.equal(ArticleService.markModeComplete(state, lib.id, 0, 3).unlocked, false);
  // 同一组确定性一致
  const again = ArticleService.generateArticle(lib, group);
  assert.equal(again.titleEn, a.titleEn);
  assert.deepEqual(again.paragraphs.map((p) => p.en), a.paragraphs.map((p) => p.en));
});

test('分组速记会话仅含该组词，完成会话可解锁文章', () => {
  const state = makeState();
  const lib = state.libraries.find((l) => l.words.length > 100);
  const group = ArticleService.getGroups(lib)[1];
  const session = StudyService.buildSession(state, lib.id, 1, { groupIndex: 1, shuffle: false });
  assert.equal(session.groupIndex, 1);
  assert.equal(session.queue.length, 100);
  assert.equal(session.queue[0].word.en, group.words[0].en);

  for (const mode of [1, 2, 3, 4, 5]) {
    const s = StudyService.buildSession(state, lib.id, mode, { groupIndex: 1, shuffle: false });
    s.passedKeys = group.words.map((w) => Id.normalizeWord(w.en));
    const res = ArticleService.markFromSession(state, s);
    assert.equal(res.unlockedGroups.length, mode === 5 ? 1 : 0);
  }
  assert.ok(ArticleService.getProgress(state, lib.id, 1).article);
  assert.equal(ArticleService.getProgress(state, lib.id, 0).done, false);
});

test('内置 30 词范文正文恰好 30 个英文词且词汇表一一对应', () => {
  const a = ArticleService.getBuiltinArticle();
  assert.equal(a.totalWords, 30);
  assert.equal(a.words.length, 30);
  const enText = a.paragraphs.map((p) => p.en).join(' ');
  const zhText = a.paragraphs.map((p) => p.zh).join(' ');
  const tokens = enText.replace(/[^A-Za-z\s]/g, ' ').trim().split(/\s+/);
  assert.equal(tokens.length, 30, '正文单词数应为 30');
  assert.equal(new Set(tokens.map((t) => t.toLowerCase())).size, 30, '30 个词应互不重复');
  assert.equal(/[\u4e00-\u9fa5]/.test(enText), false, '英文正文不应混入中文');
  assert.ok(/[\u4e00-\u9fa5]/.test(zhText), '中文译文应包含中文');
  assert.equal(ArticleService.getArticle({}, ArticleService.BUILTIN_ID, 0), a);
  const wordSet = new Set(a.words.map((w) => w.en.toLowerCase()));
  tokens.forEach((t) => assert.ok(wordSet.has(t.toLowerCase()), '词汇表缺少 ' + t));
});

test('分组按进度自动加载，不一次展示全部分组', () => {
  const state = makeState();
  const lib = state.libraries.find((l) => l.words.length > 300);
  const all = ArticleService.getGroups(lib).length;
  assert.ok(all >= 4);
  assert.equal(ArticleService.getVisibleGroups(state, lib).length, 1);
  assert.equal(ArticleService.getVisibleCount(state, lib, 0), 1);

  ArticleService.markModeComplete(state, lib.id, 0, 1);
  assert.equal(ArticleService.getVisibleCount(state, lib, 0), 2, '第 1 组有进度后自动加载第 2 组');
  ArticleService.markModeComplete(state, lib.id, 0, 2);
  assert.equal(ArticleService.getVisibleCount(state, lib, 0), 2, '同组进度不重复加载');
  ArticleService.markModeComplete(state, lib.id, 1, 1);
  assert.equal(ArticleService.getVisibleCount(state, lib, 0), 3);

  ArticleService.loadMoreGroups(state, lib, 1);
  assert.equal(ArticleService.getVisibleCount(state, lib), 4);
  ArticleService.loadMoreGroups(state, lib, 99);
  assert.equal(ArticleService.getVisibleCount(state, lib), all, '手动加载不超过总组数');
});

test('内置词库总量 5000 词、五库分配合理且全库无重复、配图合法', () => {
  const libs = BuiltinLists.getBuiltinLibraries();
  assert.deepEqual(libs.map((l) => l.words.length), [500, 700, 900, 1300, 1600]);
  assert.equal(libs.reduce((n, l) => n + l.words.length, 0), 5000);
  const scenes = new Set(Config.sceneNames);
  const seen = new Set();
  libs.forEach((lib) => {
    const local = new Set();
    lib.words.forEach((w) => {
      assert.match(w.en, /^[A-Za-z][A-Za-z\s'’-]*$/, '非法英文：' + w.en);
      assert.ok(w.zh && /[\u4e00-\u9fa5]/.test(w.zh), '释义异常：' + w.en + ' / ' + w.zh);
      assert.ok(w.emoji, '缺少图像：' + w.en);
      assert.ok(scenes.has(w.scene), '未知场景：' + w.scene);
      const key = Id.normalizeWord(w.en);
      assert.ok(!local.has(key), '库内重复：' + lib.name + '/' + w.en);
      assert.ok(!seen.has(key), '跨库重复：' + w.en);
      local.add(key);
      seen.add(key);
    });
  });
  assert.equal(seen.size, 5000);
});

test('分组可新建、删除、单独增删单词，并支持自定义组进度与文章', () => {
  const state = makeState();
  const lib = state.libraries.find((l) => l.words.length > 100);
  const [w1, w2, w3] = lib.words;
  const k1 = Id.normalizeWord(w1.en), k2 = Id.normalizeWord(w2.en), k3 = Id.normalizeWord(w3.en);
  const g = ArticleService.createGroup(state, lib, '我的高频词', [w1.en, w2.en]);
  assert.equal(g.custom, true);
  assert.equal(g.label, '我的高频词');
  assert.deepEqual(g.wordKeys, [k1, k2]);
  assert.equal(ArticleService.findGroup(state, lib, g.id).words.length, 2);

  // 添加 / 去掉单词（含重复词忽略）
  ArticleService.addWordsToGroup(state, lib, g.id, [w3.en, w1.en]);
  assert.deepEqual(ArticleService.findGroup(state, lib, g.id).wordKeys, [k1, k2, k3]);
  ArticleService.removeWordsFromGroup(state, lib, g.id, [w2.en]);
  assert.deepEqual(ArticleService.findGroup(state, lib, g.id).wordKeys, [k1, k3]);

  // 自定义组会话与 5 模式解锁文章
  const session = StudyService.buildSession(state, lib.id, 1, { groupIndex: g.id, shuffle: false });
  assert.equal(session.groupIndex, g.id);
  assert.equal(session.queue.length, 2);
  let unlocked = false;
  for (const mode of [1, 2, 3, 4, 5]) {
    const res = ArticleService.markModeComplete(state, lib.id, g.id, mode);
    if (res.unlocked) unlocked = true;
  }
  assert.equal(unlocked, true);
  assert.ok(ArticleService.getProgress(state, lib.id, g.id).article);
  assert.equal(ArticleService.listArticles(state).length, 1);

  // 编辑自动组：首次编辑转为自定义组并保留原 progress key
  const edited = ArticleService.setGroupWords(state, lib, 0, [w1.en, w3.en]);
  assert.equal(edited.custom, true);
  assert.equal(edited.id, '0');
  assert.equal(ArticleService.getAllGroups(state, lib).filter((x) => x.id === '0').length, 1);

  // 删除分组后不再出现，进度一并清除
  assert.equal(ArticleService.deleteGroup(state, lib, g.id), true);
  assert.equal(ArticleService.findGroup(state, lib, g.id), null);
  assert.equal(ArticleService.getProgress(state, lib.id, g.id).article, null);
});

test('旧版本地词库自动升级合并至 5000 词，保留用户编辑与自定义词库', () => {
  const fresh = BuiltinLists.getBuiltinLibraries();
  const oldState = Storage.createState(fresh);
  oldState.builtinVocabVersion = 0;
  // 模拟旧版 1512 词分布（71 / 78 / 88 / 354 / 921）
  oldState.libraries.forEach((lib, i) => {
    lib.words = lib.words.slice(0, [71, 78, 88, 354, 921][i]);
  });
  const first = oldState.libraries[0];
  const editedWord = first.words[0];
  LibraryService.updateWord(oldState, first.id, editedWord.id, { zh: '我改过的释义' });
  const imageWord = first.words[1];
  LibraryService.updateWord(oldState, first.id, imageWord.id, { customImage: 'data:image/png;base64,abc' });
  const emojiWord = first.words[2];
  LibraryService.updateWord(oldState, first.id, emojiWord.id, { emoji: '🦄', customImage: '' });
  first.name = '我改名的日常词库';
  oldState.customGroups[first.id] = [{ id: 'g1', name: '自选', wordKeys: [editedWord.en] }];
  oldState.stats.studied = 42;
  const oldCustom = {
    id: 'lib_custom_1', name: '我的词库', builtin: false,
    words: [LibraryService.makeWord('zebra', '斑马')]
  };
  oldState.libraries.push(oldCustom);

  const store = { [Config.storageKey]: JSON.stringify(oldState) };
  const prev = globalThis.localStorage;
  globalThis.localStorage = {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; }
  };
  try {
    const upgraded = Storage.ensureInitialized(fresh);
    const builtins = upgraded.libraries.filter((l) => l.builtin);
    assert.equal(builtins.reduce((n, l) => n + l.words.length, 0), 5000);
    assert.equal(upgraded.builtinVocabVersion, Config.builtinVocabVersion);
    assert.equal(builtins[0].name, '我改名的日常词库');
    assert.equal(builtins[0].words.find((w) => w.en === editedWord.en).zh, '我改过的释义');
    assert.equal(builtins[0].words.find((w) => w.en === imageWord.en).customImage, 'data:image/png;base64,abc');
    assert.equal(builtins[0].words.find((w) => w.en === emojiWord.en).emoji, '🦄');
    assert.equal(builtins[1].words.find((w) => w.en === 'outer').emoji, '🚪');
    assert.ok(upgraded.libraries.find((l) => l.id === oldCustom.id));
    assert.equal(upgraded.customGroups[first.id].length, 1);
    assert.equal(upgraded.stats.studied, 42);
    // 重复启动不会重复合并
    const again = Storage.ensureInitialized(fresh);
    assert.equal(again.libraries.filter((l) => l.builtin).reduce((n, l) => n + l.words.length, 0), 5000);
  } finally {
    globalThis.localStorage = prev;
  }
});

test('旧版误写入 groupProgress 的自定义分组自动迁移回 customGroups', () => {
  const state = makeState();
  const lib = state.libraries[0];
  state.groupProgress[lib.id] = [1, {
    id: '0', name: '第 1 组 · 由自动组编辑',
    wordKeys: ['apple', 'banana'], fromStart: 1
  }];
  const fixed = Storage.normalize(state);
  assert.equal(fixed.customGroups[lib.id].length, 1);
  assert.equal(fixed.customGroups[lib.id][0].id, '0');
  assert.deepEqual(fixed.deletedAutoGroups[lib.id], [1]);
  assert.equal(fixed.groupProgress[lib.id], undefined);
  const session = StudyService.buildSession(fixed, lib.id, 1, { groupIndex: '0', shuffle: false });
  assert.equal(session.queue.length, 2);
});

test('内置 5000 词配图与语义映射一致，且常见具体词不使用默认兜底', () => {
  const fresh = BuiltinLists.getBuiltinLibraries();
  const all = fresh.flatMap((lib) => lib.words);
  assert.equal(all.length, 5000);
  const extraWords = new Set(Object.values(VocabExtra).flat().map((r) => r[0].toLowerCase()));
  const mismatched = all.filter((w) => extraWords.has(w.en.toLowerCase())
    && SemanticMap.mapWord(w.en, w.zh).emoji !== w.emoji);
  assert.equal(mismatched.length, 0, '扩充词表 emoji 应与 SemanticMap 同步');
  const target = {
    outer: '🚪', folk: '👥', ox: '🐂', rough: '🪨', gram: '⚖️',
    ant: '🐜', cow: '🐂', pig: '🐷', red: '🔴', garlic: '🧄', jewel: '💎'
  };
  Object.keys(target).forEach((en) => {
    const w = all.find((x) => x.en === en);
    assert.ok(w, '存在词 ' + en);
    assert.equal(w.emoji, target[en], en + ' 的配图应贴合词义');
  });
  const matched = all.filter((w) => SemanticMap.mapWord(w.en, w.zh).matched).length;
  assert.equal(matched, all.length, '5000 内置词语义映射应 100% 命中，无中性兜底');
});

test('速记模式词序与速记文章 100 词分组边界一致，组内随机不跨组', () => {
  const words = [];
  for (let i = 0; i < 250; i += 1) words.push({ en: 'w' + i, zh: '词' + i, emoji: '✨' });
  const shuffled = StudyService.shuffleWithinGroups(words, 100);
  assert.equal(shuffled.length, words.length);
  for (let i = 0; i < 3; i += 1) {
    const slice = shuffled.slice(i * 100, i * 100 + 100).map((w) => w.en).sort();
    const expected = words.slice(i * 100, i * 100 + 100).map((w) => w.en).sort();
    assert.deepEqual(slice, expected, '第 ' + (i + 1) + ' 组不应混入其他组的词');
  }
});

test('速记文章分组进度与速记模式学习记录保持同步，且分组续学不混入词库其他词', () => {
  const state = makeState();
  const lib = state.libraries[0];
  const group = ArticleService.getAllGroups(state, lib)[0];
  const session = StudyService.buildSession(state, lib.id, 4, { groupIndex: group.id, shuffle: false });
  const passed = session.queue.slice(0, 2).map((i) => Id.normalizeWord(i.word.en));
  session.index = 2;
  session.passedKeys = passed;
  StudyService.saveProgress(state, session);

  const key = StudyService.recordKey(lib.id, 4, group.id);
  const p = ArticleService.getProgress(state, lib.id, group.id);
  assert.equal(p.passedCount, 2, '速记文章应显示与速记模式一致的已通过词数');
  assert.equal(p.modes.length, 0, '未通过全组词前不应标记该模式完成');

  const restored = StudyService.restoreSession(state, key);
  assert.ok(restored, '分组学习记录应可续学');
  assert.equal(restored.queue.length, group.words.length, '分组续学词数应等于该分组词数');
  assert.deepEqual(restored.queue.map((i) => i.word.en), group.words.map((w) => w.en));
  assert.ok(restored.queue.every((i) => i.options && i.options.length === Config.quizOptionCount));

  StudyService.clearProgress(state, key);
  assert.equal(ArticleService.getProgress(state, lib.id, group.id).passedCount, 0,
    '删除学习记录后速记文章已通过词数应同步清空');
});

test('5 种速记模式均与速记文章分组进度逐模式同步，全部通过后解锁文章', () => {
  const state = makeState();
  const lib = state.libraries[0];
  const group = ArticleService.getAllGroups(state, lib)[0];
  const passedAll = group.words.map((w) => Id.normalizeWord(w.en));

  for (const mode of Config.modes) {
    const session = StudyService.buildSession(state, lib.id, mode.id, { groupIndex: group.id, shuffle: false });
    assert.equal(session.queue.length, group.words.length, '模式 ' + mode.id + ' 词表应等于分组词表');
    if (mode.quiz) {
      session.queue.forEach((item) => {
        assert.equal(item.options.length, Config.quizOptionCount, '模式 ' + mode.id + ' 应生成 4 个选项');
        const correct = item.options.find((o) => o.correct);
        assert.ok(correct, '模式 ' + mode.id + ' 应有正确选项');
      });
    }
    session.passedKeys = passedAll.slice();
    session.index = session.queue.length - 1;
    const rec = StudyService.saveProgress(state, session);
    assert.ok(rec && rec.passedKeys.length === passedAll.length, '模式 ' + mode.id + ' 学习记录应保存全部通过词');

    const p = ArticleService.getProgress(state, lib.id, group.id);
    assert.ok(p.modes.indexOf(mode.id) !== -1, '模式 ' + mode.id + ' 应即时同步到速记文章分组进度');
    assert.equal(p.passedCount, passedAll.length, '模式 ' + mode.id + ' 已通过词数应同步');
    StudyService.clearProgress(state, keyOf(lib.id, mode.id, group.id));
  }

  const final = ArticleService.getProgress(state, lib.id, group.id);
  assert.equal(final.modes.length, 5, '5 种模式应全部同步完成');
  assert.equal(final.done, true);
  assert.ok(final.article && final.article.words.length > 0, '5 种模式完成后应解锁分组文章');
});

test('不同模式的通过记录互不串用，单模式全通过只同步该模式', () => {
  const state = makeState();
  const lib = state.libraries[0];
  const group = ArticleService.getAllGroups(state, lib)[0];
  const all = group.words.map((w) => Id.normalizeWord(w.en));

  const s1 = StudyService.buildSession(state, lib.id, 1, { groupIndex: group.id, shuffle: false });
  s1.passedKeys = all.slice();
  s1.index = s1.queue.length - 1;
  StudyService.saveProgress(state, s1);

  const s2 = StudyService.buildSession(state, lib.id, 4, { groupIndex: group.id, shuffle: false });
  s2.passedKeys = [all[0]];
  s2.index = 1;
  StudyService.saveProgress(state, s2);

  const p = ArticleService.getProgress(state, lib.id, group.id);
  assert.deepEqual(p.modes, [1], '仅模式 1 应同步完成，模式 4 不应借用模式 1 的通过记录');
  assert.equal(p.done, false);
  assert.equal(p.article, null);
});

test('整轮完成后学习记录保留，模式页可查看成绩与重来，再次打开从头开始', () => {
  const state = makeState();
  const lib = state.libraries[0];
  const session = StudyService.buildSession(state, lib.id, 2, { shuffle: false });
  session.index = session.queue.length;
  session.stats.correct = session.queue.length - 1;
  session.stats.wrong = 1;
  session.passedKeys = session.queue.slice(0, -1).map((i) => Id.normalizeWord(i.word.en));
  const rec = StudyService.saveProgress(state, session);
  assert.equal(rec.completed, true);
  assert.equal(rec.index, session.queue.length);

  const key = StudyService.recordKey(lib.id, 2, null);
  const records = StudyService.getResumableRecords(state);
  assert.equal(records.length, 1, '整轮完成的记录不应被清除');
  assert.equal(records[0].completed, true);
  assert.equal(records[0].stats.correct, session.queue.length - 1);
  assert.equal(StudyService.restoreSession(state, key).index, 0, '已完成记录再次打开应从头开始新的一轮');

  const studySrc = fs.readFileSync('src/ui/views/study.js', 'utf8');
  assert.equal(/clearProgress\s*\(/.test(studySrc), false, '完成页不应清除学习记录');
});

function keyOf(libId, mode, groupIndex) {
  return StudyService.recordKey(libId, mode, groupIndex);
}
