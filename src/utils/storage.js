(function (root, factory) {
  const deps = {
    Config: root.PW && root.PW.Config,
    Errors: root.PW && root.PW.Errors
  };
  const api = factory(deps);
  root.PW = root.PW || {};
  root.PW.Storage = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (deps) {
  'use strict';

  const Config = deps.Config || (typeof require === 'function' ? require('../config.js') : null);
  const Errors = deps.Errors || (typeof require === 'function' ? require('../errors.js') : null);

  const KEY = Config.storageKey;

  function createState(builtinLibraries) {
    return {
      version: 1,
      settings: Object.assign({}, Config.defaultSettings),
      libraries: (builtinLibraries || []).map(function (lib) {
        return JSON.parse(JSON.stringify(lib));
      }),
      mistakes: [],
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
    state.settings = Object.assign({}, Config.defaultSettings, state.settings || {});
    state.libraries = Array.isArray(state.libraries) ? state.libraries : [];
    state.mistakes = Array.isArray(state.mistakes) ? state.mistakes : [];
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
    // 补齐内置词库（版本升级或用户删除后恢复）
    const ids = new Set(state.libraries.map(function (lib) { return lib.id; }));
    (builtinLibraries || []).forEach(function (lib) {
      if (!ids.has(lib.id)) {
        state.libraries.push(JSON.parse(JSON.stringify(lib)));
      }
    });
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
