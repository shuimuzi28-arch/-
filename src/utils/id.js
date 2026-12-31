(function (root, factory) {
  const api = factory();
  root.PW = root.PW || {};
  root.PW.Id = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  let counter = 0;

  function uid(prefix) {
    counter += 1;
    const time = Date.now().toString(36);
    const rand = Math.random().toString(36).slice(2, 7);
    return (prefix || 'id') + '_' + time + '_' + counter.toString(36) + rand;
  }

  function hashString(str) {
    let h = 2166136261;
    const s = String(str || '');
    for (let i = 0; i < s.length; i += 1) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function seededRandom(seed) {
    let a = typeof seed === 'number' ? seed >>> 0 : hashString(seed);
    return function next() {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function normalizeWord(word) {
    return String(word || '').trim().toLowerCase().replace(/\s+/g, ' ');
  }

  return { uid, hashString, seededRandom, normalizeWord };
});
