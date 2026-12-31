(function (root, factory) {
  const deps = {
    Id: root.PW && root.PW.Id,
    Errors: root.PW && root.PW.Errors
  };
  const api = factory(deps);
  root.PW = root.PW || {};
  root.PW.MistakeService = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (deps) {
  'use strict';

  const Id = deps.Id || (typeof require === 'function' ? require('../utils/id.js') : null);

  function mistakeId(word) {
    const key = Id.normalizeWord(word.en).replace(/[^a-z0-9]+/g, '_');
    return 'ms_' + key;
  }

  function addMistake(state, word, sourceLibName, reason) {
    const key = Id.normalizeWord(word.en);
    const id = mistakeId(word);
    const now = Date.now();
    const existing = state.mistakes.find(function (m) { return Id.normalizeWord(m.en) === key; });

    if (existing) {
      existing.wrongCount = (existing.wrongCount || 1) + 1;
      existing.lastWrongAt = now;
      existing.lastReason = reason || 'wrong';
      if (word.customImage) existing.customImage = word.customImage;
      if (sourceLibName) existing.sourceLibName = sourceLibName;
      if (word.emoji && !existing.customImage) existing.emoji = word.emoji;
      return { added: false, entry: existing };
    }

    const entry = {
      id: id,
      en: word.en,
      zh: word.zh || '',
      phonetic: word.phonetic || '',
      pos: word.pos || '',
      emoji: word.emoji || '✨',
      scene: word.scene || 'abstract',
      customImage: word.customImage || '',
      sourceLibName: sourceLibName || '',
      wrongCount: 1,
      lastReason: reason || 'wrong',
      lastWrongAt: now,
      createdAt: now
    };
    state.mistakes.unshift(entry);
    return { added: true, entry: entry };
  }

  function editMistake(state, id, patch) {
    const idx = state.mistakes.findIndex(function (m) { return m.id === id; });
    if (idx === -1) return { ok: false, error: '词条不存在' };
    const old = state.mistakes[idx];
    const p = patch || {};
    const en = String(p.en != null ? p.en : old.en).trim();
    const zh = String(p.zh != null ? p.zh : old.zh).trim();
    if (!en || !zh) return { ok: false, error: '英文和中文释义都不能为空' };
    const key = Id.normalizeWord(en);
    const dup = state.mistakes.find(function (m) {
      return m.id !== id && Id.normalizeWord(m.en) === key;
    });
    if (dup) return { ok: false, error: '修改词库中已存在「' + en + '」' };
    const updated = Object.assign({}, old, {
      id: mistakeId({ en: en }),
      en: en,
      zh: zh,
      phonetic: p.phonetic != null ? String(p.phonetic).trim() : old.phonetic,
      emoji: p.emoji || old.emoji,
      scene: p.scene || old.scene,
      customImage: p.customImage != null ? p.customImage : old.customImage
    });
    state.mistakes[idx] = updated;
    return { ok: true, entry: updated };
  }

  function removeMistake(state, id) {
    const before = state.mistakes.length;
    state.mistakes = state.mistakes.filter(function (m) { return m.id !== id; });
    return before !== state.mistakes.length;
  }

  function removeByWord(state, word) {
    const key = Id.normalizeWord(word.en);
    const before = state.mistakes.length;
    state.mistakes = state.mistakes.filter(function (m) { return Id.normalizeWord(m.en) !== key; });
    return before !== state.mistakes.length;
  }

  function clearMistakes(state) {
    state.mistakes = [];
  }

  function getByWord(state, word) {
    const key = Id.normalizeWord(word.en);
    return state.mistakes.find(function (m) { return Id.normalizeWord(m.en) === key; }) || null;
  }

  function hasDuplicates(state) {
    const seen = new Set();
    for (let i = 0; i < state.mistakes.length; i += 1) {
      const key = Id.normalizeWord(state.mistakes[i].en);
      if (seen.has(key)) return true;
      seen.add(key);
    }
    return false;
  }

  return { mistakeId, addMistake, editMistake, removeMistake, removeByWord, clearMistakes, getByWord, hasDuplicates };
});
