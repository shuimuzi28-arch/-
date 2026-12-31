(function (root, factory) {
  const deps = {
    Config: root.PW && root.PW.Config,
    Errors: root.PW && root.PW.Errors,
    Id: root.PW && root.PW.Id
  };
  const api = factory(deps);
  root.PW = root.PW || {};
  root.PW.Storage = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (deps) {
  'use strict';

  const Config = deps.Config || (typeof require === 'function' ? require('../config.js') : null);
  const Errors = deps.Errors || (typeof require === 'function' ? require('../errors.js') : null);
  const Id = deps.Id || (typeof require === 'function' ? require('../utils/id.js') : null);

  const KEY = Config.storageKey;

  function createState(builtinLibraries) {
    return {
      version: 1,
      builtinVocabVersion: Number(Config.builtinVocabVersion) || 0,
      settings: Object.assign({}, Config.defaultSettings),
      libraries: (builtinLibraries || []).map(function (lib) {
        return JSON.parse(JSON.stringify(lib));
      }),
      mistakes: [],
      studyRecords: {},
      groupProgress: {},
      groupExtra: {},
      customGroups: {},
      deletedAutoGroups: {},
      stats: { studied: 0, correct: 0, wrong: 0, sessions: 0 },
      updatedAt: Date.now()
    };
  }

  function load() {
    let raw;
    try {
      raw = globalThis.localStorage.getItem(KEY);
    } catch (err) {
      throw new Errors.StorageError('当前浏览器禁止本地存储，无法保存学习数据', err);
    }
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return null;
      return normalize(parsed);
    } catch (err) {
      throw new Errors.StorageError('本地学习数据损坏，可在设置中重置', err);
    }
  }

  function normalize(state) {
    state.version = state.version || 1;
    state.builtinVocabVersion = Number(state.builtinVocabVersion) || 0;
    state.settings = Object.assign({}, Config.defaultSettings, state.settings || {});
    state.libraries = Array.isArray(state.libraries) ? state.libraries : [];
    state.mistakes = Array.isArray(state.mistakes) ? state.mistakes : [];
    state.studyRecords = (state.studyRecords && typeof state.studyRecords === 'object' && !Array.isArray(state.studyRecords))
      ? state.studyRecords : {};
    state.groupProgress = (state.groupProgress && typeof state.groupProgress === 'object') ? state.groupProgress : {};
    state.groupExtra = (state.groupExtra && typeof state.groupExtra === 'object') ? state.groupExtra : {};
    state.customGroups = (state.customGroups && typeof state.customGroups === 'object') ? state.customGroups : {};
    state.deletedAutoGroups = (state.deletedAutoGroups && typeof state.deletedAutoGroups === 'object') ? state.deletedAutoGroups : {};
    // 修复旧版 ensureMap 重名导致自定义分组/删除标记误写入 groupProgress 的数据
    if (state.groupProgress && typeof state.groupProgress === 'object') {
      Object.keys(state.groupProgress).forEach(function (libId) {
        const val = state.groupProgress[libId];
        if (!Array.isArray(val)) return;
        const customs = Array.isArray(state.customGroups[libId]) ? state.customGroups[libId].slice() : [];
        const deleted = Array.isArray(state.deletedAutoGroups[libId]) ? state.deletedAutoGroups[libId].slice() : [];
        val.forEach(function (item) {
          if (typeof item === 'number' || typeof item === 'string') {
            if (deleted.indexOf(item) === -1) deleted.push(item);
          } else if (item && typeof item === 'object' && Array.isArray(item.wordKeys)) {
            if (!customs.some(function (c) { return String(c.id) === String(item.id); })) customs.push(item);
          }
        });
        if (customs.length) state.customGroups[libId] = customs;
        if (deleted.length) state.deletedAutoGroups[libId] = deleted;
        delete state.groupProgress[libId];
      });
    }
    state.stats = Object.assign({ studied: 0, correct: 0, wrong: 0, sessions: 0 }, state.stats || {});
    return state;
  }

  function save(state) {
    state.updatedAt = Date.now();
    try {
      globalThis.localStorage.setItem(KEY, JSON.stringify(state));
      return true;
    } catch (err) {
      throw new Errors.StorageError('本地存储空间不足，请清理自定义图片或导出备份后重试', err);
    }
  }

  // 将新版内置词表合并进旧本地词库：以新版词表为基底，保留用户手工改写与自定义图片
  function mergeBuiltinLibrary(oldLib, freshLib) {
    const fresh = JSON.parse(JSON.stringify(freshLib));
    const oldWords = Array.isArray(oldLib.words) ? oldLib.words : [];
    const freshWords = Array.isArray(fresh.words) ? fresh.words : [];
    const oldByKey = new Map();
    oldWords.forEach(function (w) { oldByKey.set(Id.normalizeWord(w.en), w); });

    const merged = freshWords.map(function (fw) {
      const ow = oldByKey.get(Id.normalizeWord(fw.en));
      if (!ow || (!ow.userEdited && !ow.customImage)) return fw;
      const copy = Object.assign({}, fw);
      if (ow.userEdited) {
        copy.zh = ow.zh;
        if (ow.phonetic) copy.phonetic = ow.phonetic;
        if (ow.pos) copy.pos = ow.pos;
      }
      if (ow.emojiEdited) {
        copy.emoji = ow.emoji;
        copy.scene = ow.scene;
      }
      if (ow.customImage) copy.customImage = ow.customImage;
      return copy;
    });

    const freshKeys = new Set(freshWords.map(function (w) { return Id.normalizeWord(w.en); }));
    oldWords.forEach(function (ow) {
      const k = Id.normalizeWord(ow.en);
      if (!k || freshKeys.has(k)) return;
      // 旧库中用户自行新增的词条保留，用户删掉的旧内置词不回填
      if (ow.userEdited || ow.customImage || ow.userAdded) {
        merged.push(JSON.parse(JSON.stringify(ow)));
      }
    });

    return Object.assign({}, fresh, {
      name: oldLib.name || fresh.name,
      words: merged
    });
  }

  function ensureInitialized(builtinLibraries) {
    let state = null;
    try {
      state = load();
    } catch (err) {
      // 数据损坏时回到初始状态，避免白屏
      state = null;
    }
    if (!state) {
      state = createState(builtinLibraries);
      save(state);
      return state;
    }
    const builtins = builtinLibraries || [];
    const targetVersion = Number(Config.builtinVocabVersion) || 0;
    const needUpgrade = (Number(state.builtinVocabVersion) || 0) < targetVersion;
    // 补齐内置词库；版本升级时把新词表合并进已存在的旧词库
    builtins.forEach(function (lib) {
      const idx = state.libraries.findIndex(function (item) { return item.id === lib.id; });
      if (idx === -1) {
        state.libraries.push(JSON.parse(JSON.stringify(lib)));
      } else if (needUpgrade) {
        state.libraries[idx] = mergeBuiltinLibrary(state.libraries[idx], lib);
      }
    });
    state.builtinVocabVersion = targetVersion;
    save(state);
    return state;
  }

  function clear() {
    try {
      globalThis.localStorage.removeItem(KEY);
    } catch (err) {
      throw new Errors.StorageError('清空本地数据失败', err);
    }
  }

  return { createState, load, save, normalize, ensureInitialized, clear };
});
