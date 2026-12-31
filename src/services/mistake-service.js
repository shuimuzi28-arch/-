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

  return { mistakeId, addMistake, removeMistake, removeByWord, clearMistakes, getByWord, hasDuplicates };
});
