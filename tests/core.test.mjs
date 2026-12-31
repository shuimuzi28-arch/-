import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Config = require('../src/config.js');
const Errors = require('../src/errors.js');
const Id = require('../src/utils/id.js');
const Storage = require('../src/utils/storage.js');
const BuiltinLists = require('../src/data/builtin-lists.js');
const SemanticMap = require('../src/data/semantic-map.js');
const LibraryService = require('../src/services/library-service.js');
const MistakeService = require('../src/services/mistake-service.js');
const StudyService = require('../src/services/study-service.js');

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
  assert.equal(SemanticMap.mapWord('zebra', '未知词').matched, false);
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
