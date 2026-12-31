(function (root, factory) {
  const deps = {
    Config: root.PW && root.PW.Config,
    Id: root.PW && root.PW.Id,
    LibraryService: root.PW && root.PW.LibraryService,
    MistakeService: root.PW && root.PW.MistakeService
  };
  const api = factory(deps);
  root.PW = root.PW || {};
  root.PW.StudyService = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (deps) {
  'use strict';

  const Config = deps.Config || (typeof require === 'function' ? require('../config.js') : null);
  const Id = deps.Id || (typeof require === 'function' ? require('../utils/id.js') : null);
  const LibraryService = deps.LibraryService || (typeof require === 'function' ? require('./library-service.js') : null);
  const MistakeService = deps.MistakeService || (typeof require === 'function' ? require('./mistake-service.js') : null);
  const ArticleService = deps.ArticleService || (typeof require === 'function' ? require('./article-service.js') : null);

  function shuffle(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  function dedupeWords(words) {
    const seen = new Set();
    const out = [];
    (words || []).forEach(function (w) {
      const key = Id.normalizeWord(w.en);
      if (!key || seen.has(key)) return;
      seen.add(key);
      out.push(w);
    });
    return out;
  }

  function buildOptions(correct, localPool, globalPool, count) {
    const n = count || Config.quizOptionCount;
    const correctKey = Id.normalizeWord(correct.en);
    const seen = new Set([correctKey, correct.emoji]);
    const distractors = [];

    function pickFrom(pool) {
      const candidates = shuffle(pool || []);
      for (let i = 0; i < candidates.length && distractors.length < n - 1; i += 1) {
        const c = candidates[i];
        const key = Id.normalizeWord(c.en);
        if (seen.has(key) || seen.has(c.emoji)) continue;
        seen.add(key);
        seen.add(c.emoji);
        distractors.push(c);
      }
    }

    // 先从同一词库挑干扰项，保证难度一致；不足时再用全局词库补足
    pickFrom(localPool);
    if (distractors.length < n - 1) pickFrom(globalPool);
    if (distractors.length < n - 1) return null;
    return shuffle([{ word: correct, correct: true }].concat(
      distractors.map(function (w) { return { word: w, correct: false }; })
    ));
  }

  function buildSession(state, libraryId, mode, options) {
    const opts = options || {};
    const lib = LibraryService.getLibrary(state, libraryId);
    const modeObj = Config.modes.find(function (m) { return m.id === Number(mode); });
    if (!modeObj) throw new Error('无效的速记模式');
    let words = dedupeWords(lib.words);
    if (!words.length) throw new Error('该词库暂无单词，请先导入或选择其他词库');
    let groupIndex = null;
    if (opts.groupIndex != null) {
      const groups = ArticleService ? ArticleService.getAllGroups(state, lib) : [];
      const group = groups.find(function (g) { return String(g.id) === String(opts.groupIndex); });
      if (!group || !group.words.length) throw new Error('该分组不存在或暂无单词');
      words = group.words;
      groupIndex = /^\d+$/.test(String(group.id)) ? Number(group.id) : group.id;
    }
    if (opts.shuffle !== false) words = shuffle(words);

    const localPool = dedupeWords(lib.words);
    const globalPool = dedupeWords(LibraryService.allWords(state));

    const queue = words.map(function (w) {
      const item = { word: w, options: null };
      if (modeObj.quiz) {
        item.options = buildOptions(w, localPool, globalPool, Config.quizOptionCount);
      }
      return item;
    });

    return {
      libraryId: libraryId,
      libraryName: lib.name,
      groupIndex: groupIndex,
      coveredKeys: [],
      mode: modeObj.id,
      modeObj: modeObj,
      isMistakeBook: libraryId === Config.mistakeLibraryId,
      queue: queue,
      index: 0,
      countdown: opts.countdown || state.settings.countdown || Config.defaultCountdown,
      stats: { total: queue.length, correct: 0, wrong: 0, skipped: 0, newMistakes: 0 }
    };
  }

  function recordResult(state, session, item, outcome) {
    const word = item.word;
    const stats = session.stats;
    const settings = state.settings || {};

    if (outcome === 'correct') {
      stats.correct += 1;
      if (session.isMistakeBook && settings.removeOnCorrect) {
        MistakeService.removeByWord(state, word);
      }
    } else if (outcome === 'wrong' || outcome === 'timeout') {
      stats.wrong += 1;
      const res = MistakeService.addMistake(state, word, session.libraryName, outcome);
      if (res.added) stats.newMistakes += 1;
      state.stats.wrong = (state.stats.wrong || 0) + 1;
    } else if (outcome === 'skipped') {
      stats.skipped += 1;
    }

    state.stats.studied = (state.stats.studied || 0) + 1;
    if (outcome === 'correct') state.stats.correct = (state.stats.correct || 0) + 1;
  }

  function finishSession(state) {
    state.stats.sessions = (state.stats.sessions || 0) + 1;
  }

  return { shuffle, dedupeWords, buildOptions, buildSession, recordResult, finishSession };
});
