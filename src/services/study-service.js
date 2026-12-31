(function (root, factory) {
  const deps = {
    Config: root.PW && root.PW.Config,
    Id: root.PW && root.PW.Id,
    LibraryService: root.PW && root.PW.LibraryService,
    MistakeService: root.PW && root.PW.MistakeService,
    ArticleService: root.PW && root.PW.ArticleService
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

  // 按速记文章的 100 词分组边界组内随机，保证「速记模式」学习记录与「速记文章」分组一一对应
  function shuffleWithinGroups(words, size) {
    const step = Math.max(1, Number(size) || (Config && Config.groupSize) || 100);
    const out = [];
    for (let i = 0; i < words.length; i += step) {
      out.push.apply(out, shuffle(words.slice(i, i + step)));
    }
    return out;
  }

  function buildOptions(correct, localPool, globalPool, count) {
    const n = count || Config.quizOptionCount;
    const correctKey = Id.normalizeWord(correct.en);
    const seen = new Set([correctKey, correct.emoji]);
    const distractors = [];

    function pickFrom(pool, distinctScene) {
      const candidates = shuffle(pool || []);
      for (let i = 0; i < candidates.length && distractors.length < n - 1; i += 1) {
        const c = candidates[i];
        const key = Id.normalizeWord(c.en);
        if (seen.has(key) || seen.has(c.emoji)) continue;
        if (distinctScene && correct.scene && c.scene === correct.scene) continue;
        seen.add(key);
        seen.add(c.emoji);
        distractors.push(c);
      }
    }

    // 优先挑选不同场景、不同词义图像的干扰项，避免看图选词出现相似画面；不足时放宽场景限制
    pickFrom(localPool, true);
    if (distractors.length < n - 1) pickFrom(globalPool, true);
    if (distractors.length < n - 1) pickFrom(localPool, false);
    if (distractors.length < n - 1) pickFrom(globalPool, false);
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
      words = dedupeWords(group.words);
      groupIndex = /^\d+$/.test(String(group.id)) ? Number(group.id) : group.id;
    }
    if (opts.shuffle !== false) {
      words = groupIndex == null ? shuffleWithinGroups(words, Config && Config.groupSize) : shuffle(words);
    }

    const localPool = groupIndex == null ? dedupeWords(lib.words) : words.slice();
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
      passedKeys: [],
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
      // 3 秒门禁：通过即从错词库移除（含普通词库中再次通过的词），直至通过为止
      if (session.isMistakeBook || settings.removeOnCorrect !== false) {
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

  // 断点续学：用「词库 + 模式 + 分组」作为记录键，只保存词键与进度，不落盘整族选项，避免占用存储
  function recordKey(libraryId, mode, groupIndex) {
    return String(libraryId) + '|' + Number(mode) + '|' + (groupIndex == null ? '' : String(groupIndex));
  }

  function saveProgress(state, session) {
    if (!state || !session || !Array.isArray(session.queue) || !session.queue.length) return null;
    const records = state.studyRecords || (state.studyRecords = {});
    const key = recordKey(session.libraryId, session.mode, session.groupIndex);
    const done = Math.max(0, Math.min(session.index, session.queue.length));
    const rec = {
      key: key,
      libraryId: session.libraryId,
      libraryName: session.libraryName,
      mode: session.mode,
      groupIndex: session.groupIndex == null ? null : session.groupIndex,
      keys: session.queue.map(function (item) { return Id.normalizeWord(item.word.en); }),
      index: done,
      completed: done >= session.queue.length,
      stats: Object.assign({}, session.stats || {}),
      passedKeys: (session.passedKeys || []).slice(),
      coveredKeys: (session.coveredKeys || []).slice(),
      countdown: session.countdown,
      updatedAt: Date.now()
    };
    records[key] = rec;
    if (ArticleService && ArticleService.syncFromStudyRecords) {
      const res = ArticleService.syncFromStudyRecords(state);
      if (res && Array.isArray(res.unlockedGroups) && res.unlockedGroups.length) {
        session.unlockedGroups = Array.from(new Set(
          (session.unlockedGroups || []).concat(res.unlockedGroups)
        ));
      }
    }
    return rec;
  }

  function clearProgress(state, key) {
    if (!state || !state.studyRecords) return;
    delete state.studyRecords[key];
    if (ArticleService && ArticleService.syncFromStudyRecords) {
      ArticleService.syncFromStudyRecords(state);
    }
  }

  function getResumableRecords(state) {
    const records = (state && state.studyRecords) || {};
    return Object.keys(records).map(function (k) { return records[k]; })
      .filter(function (r) {
        return r && Array.isArray(r.keys) && r.keys.length > 0 &&
          Number(r.index) >= 0 && Number(r.index) <= r.keys.length;
      })
      .sort(function (a, b) { return (Number(b.updatedAt) || 0) - (Number(a.updatedAt) || 0); });
  }

  function restoreSession(state, key) {
    const records = (state && state.studyRecords) || {};
    const rec = records[key];
    if (!rec || !Array.isArray(rec.keys) || !rec.keys.length) return null;
    const modeObj = Config.modes.find(function (m) { return m.id === Number(rec.mode); });
    if (!modeObj) return null;

    let lib;
    if (rec.libraryId === Config.mistakeLibraryId) {
      lib = { id: Config.mistakeLibraryId, name: '修改词库', words: state.mistakes || [] };
    } else {
      lib = LibraryService.getLibrary(state, rec.libraryId);
    }
    if (!lib) return null;

    // 分组学习记录只从对应分组取词，避免续学时混入词库其他分组的单词
    let scopeWords = dedupeWords(lib.words);
    if (rec.groupIndex != null && ArticleService && ArticleService.findGroup) {
      const group = ArticleService.findGroup(state, lib, rec.groupIndex);
      if (group && group.words.length) scopeWords = dedupeWords(group.words);
    }
    const byKey = new Map();
    scopeWords.forEach(function (w) { byKey.set(Id.normalizeWord(w.en), w); });
    const queue = [];
    let droppedBefore = 0;
    rec.keys.forEach(function (k, i) {
      const w = byKey.get(k);
      if (!w) {
        if (i < Number(rec.index)) droppedBefore += 1;
        return;
      }
      queue.push({ word: w, options: null });
    });
    if (!queue.length) {
      clearProgress(state, key);
      return null;
    }

    const localPool = scopeWords;
    const globalPool = dedupeWords(LibraryService.allWords(state));
    if (modeObj.quiz) {
      queue.forEach(function (item) {
        item.options = buildOptions(item.word, localPool, globalPool, Config.quizOptionCount);
      });
    }

    const stats = Object.assign(
      { total: queue.length, correct: 0, wrong: 0, skipped: 0, newMistakes: 0 },
      rec.stats || {}
    );
    stats.total = queue.length;
    const rawIndex = Number(rec.index) || 0;
    // 已完成的整轮记录如再次打开，从头开始新的一轮
    const index = rawIndex >= queue.length
      ? 0
      : Math.max(0, Math.min(rawIndex - droppedBefore, queue.length - 1));
    return {
      libraryId: rec.libraryId,
      libraryName: lib.name || rec.libraryName,
      groupIndex: rec.groupIndex == null ? null : rec.groupIndex,
      coveredKeys: (rec.coveredKeys || []).slice(),
      passedKeys: (rec.passedKeys || []).slice(),
      mode: modeObj.id,
      modeObj: modeObj,
      isMistakeBook: rec.libraryId === Config.mistakeLibraryId,
      queue: queue,
      index: index,
      countdown: rec.countdown || state.settings.countdown || Config.defaultCountdown,
      stats: stats,
      resumed: true
    };
  }

  return {
    shuffle, shuffleWithinGroups, dedupeWords, buildOptions, buildSession, recordResult, finishSession,
    recordKey, saveProgress, clearProgress, getResumableRecords, restoreSession
  };
});
