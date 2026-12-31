(function (root, factory) {
  const deps = {
    Config: root.PW && root.PW.Config,
    Errors: root.PW && root.PW.Errors,
    Id: root.PW && root.PW.Id,
    SemanticMap: root.PW && root.PW.SemanticMap
  };
  const api = factory(deps);
  root.PW = root.PW || {};
  root.PW.LibraryService = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (deps) {
  'use strict';

  const Config = deps.Config || (typeof require === 'function' ? require('../config.js') : null);
  const Errors = deps.Errors || (typeof require === 'function' ? require('../errors.js') : null);
  const Id = deps.Id || (typeof require === 'function' ? require('../utils/id.js') : null);
  const SemanticMap = deps.SemanticMap || (typeof require === 'function' ? require('../data/semantic-map.js') : null);

  const VALID_EN = /^[A-Za-z][A-Za-z\s'’\-]*$/;
  const HEADER_HINT = /^(word|words|english|en|单词|英文|词汇)$/i;

  function makeWord(en, zh, extra) {
    const opts = extra || {};
    const mapped = SemanticMap.mapWord(en, zh, opts.emoji);
    return {
      id: opts.id || Id.uid('w'),
      en: en.trim(),
      zh: zh.trim(),
      phonetic: opts.phonetic ? String(opts.phonetic).trim() : '',
      pos: opts.pos ? String(opts.pos).trim() : '',
      emoji: mapped.emoji,
      scene: opts.scene || mapped.scene,
      customImage: opts.customImage || '',
      autoMapped: !opts.emoji && !opts.scene
    };
  }

  function splitCsvLine(line, delimiter) {
    const out = [];
    let cur = '';
    let quoted = false;
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (ch === '"') {
        if (quoted && line[i + 1] === '"') {
          cur += '"';
          i += 1;
        } else {
          quoted = !quoted;
        }
      } else if (ch === delimiter && !quoted) {
        out.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  }

  function fromJson(text) {
    let data;
    try {
      data = JSON.parse(text);
    } catch (err) {
      throw new Errors.ValidationError('JSON 格式有误，请检查文件内容');
    }
    const list = Array.isArray(data) ? data : (data && Array.isArray(data.words) ? data.words : null);
    if (!list) throw new Errors.ValidationError('JSON 需为词条数组，或包含 words 数组的对象');
    return list.map(function (item) {
      return {
        en: String(item.en || item.word || item.english || '').trim(),
        zh: String(item.zh || item.meaning || item.translation || item.chinese || '').trim(),
        phonetic: String(item.phonetic || item.ipa || ''),
        pos: String(item.pos || ''),
        emoji: String(item.emoji || ''),
        scene: String(item.scene || '')
      };
    });
  }

  function fromDelimited(text) {
    const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/);
    const rows = [];
    lines.forEach(function (raw) {
      const line = raw.trim();
      if (!line) return;
      let cols;
      // 逐行识别分隔符，兼容混排（如首行空格分隔、后续行逗号分隔）
      const delimiter = line.indexOf('\t') !== -1 ? '\t'
        : (line.indexOf(',') !== -1 ? ',' : (line.indexOf(';') !== -1 ? ';' : null));
      if (delimiter) {
        cols = splitCsvLine(line, delimiter);
      } else if (/\s{2,}|\s+[-–—]\s+/.test(line)) {
        cols = line.split(/\s{2,}|\s+[-–—]\s+/).map(function (s) { return s.trim(); });
      } else {
        const m = line.match(/^([A-Za-z][A-Za-z\s'’\-]*?)\s+(.+)$/);
        cols = m ? [m[1], m[2]] : [line];
      }
      if (cols.length < 2) {
        rows.push({ en: cols[0] || '', zh: '', raw: line });
      } else {
        rows.push({
          en: cols[0] || '',
          zh: cols[1] || '',
          phonetic: cols[2] || '',
          pos: cols[3] || '',
          emoji: cols[4] || ''
        });
      }
    });
    if (rows.length && HEADER_HINT.test(rows[0].en)) rows.shift();
    return rows;
  }

  function parseImport(text, filename) {
    const source = String(text || '').trim();
    if (!source) throw new Errors.ValidationError('导入内容为空');
    const name = String(filename || '').toLowerCase();
    const isJson = name.endsWith('.json') || source[0] === '[' || source[0] === '{';
    const rows = isJson ? fromJson(source) : fromDelimited(source);

    const words = [];
    const seen = new Set();
    const skipped = [];
    rows.forEach(function (row, index) {
      const en = String(row.en || '').trim();
      const zh = String(row.zh || '').trim();
      if (!VALID_EN.test(en) || !zh) {
        skipped.push({ line: index + 1, en: en, zh: zh });
        return;
      }
      const key = Id.normalizeWord(en);
      if (seen.has(key)) return;
      seen.add(key);
      words.push(makeWord(en, zh, row));
    });

    if (!words.length) {
      throw new Errors.ValidationError('未识别到有效词条，请按示例格式整理后再导入', { skipped: skipped });
    }
    return { words: words, skipped: skipped, format: isJson ? 'json' : 'text' };
  }

  function createLibrary(name, words, desc) {
    const title = String(name || '').trim();
    if (!title) throw new Errors.ValidationError('请填写词库名称');
    if (!Array.isArray(words) || !words.length) throw new Errors.ValidationError('词库不能为空');
    return {
      id: Id.uid('lib'),
      name: title,
      desc: String(desc || '自定义导入词库').trim(),
      category: 'custom',
      builtin: false,
      words: words,
      createdAt: Date.now()
    };
  }

  function getLibrary(state, id) {
    if (id === Config.mistakeLibraryId) {
      return {
        id: Config.mistakeLibraryId,
        name: '修改词库',
        desc: '速记答错或超时的单词自动收进这里，去重后重新学习',
        category: 'mistakes',
        builtin: false,
        words: state.mistakes.map(function (m) {
          return Object.assign({}, m, { sourceLibName: m.sourceLibName });
        })
      };
    }
    const found = state.libraries.find(function (l) { return l.id === id; });
    if (!found) throw new Errors.NotFoundError('词库不存在或已被删除');
    return found;
  }

  function updateWord(state, libId, wordId, patch) {
    if (libId === Config.mistakeLibraryId) {
      const idx = state.mistakes.findIndex(function (w) { return w.id === wordId; });
      if (idx === -1) throw new Errors.NotFoundError('词条不存在');
      state.mistakes[idx] = Object.assign({}, state.mistakes[idx], patch);
      return state.mistakes[idx];
    }
    const lib = getLibrary(state, libId);
    const idx = lib.words.findIndex(function (w) { return w.id === wordId; });
    if (idx === -1) throw new Errors.NotFoundError('词条不存在');
    const next = Object.assign({}, lib.words[idx], patch, { userEdited: true });
    if (Object.prototype.hasOwnProperty.call(patch || {}, 'emoji')) next.emojiEdited = true;
    lib.words[idx] = next;
    return lib.words[idx];
  }

  function deleteWord(state, libId, wordId) {
    if (libId === Config.mistakeLibraryId) {
      state.mistakes = state.mistakes.filter(function (w) { return w.id !== wordId; });
      return;
    }
    const lib = getLibrary(state, libId);
    lib.words = lib.words.filter(function (w) { return w.id !== wordId; });
  }

  function deleteLibrary(state, libId) {
    const lib = getLibrary(state, libId);
    if (lib.builtin) throw new Errors.ValidationError('内置词库不可删除');
    state.libraries = state.libraries.filter(function (l) { return l.id !== libId; });
  }

  function renameLibrary(state, libId, name) {
    const title = String(name || '').trim();
    if (!title) throw new Errors.ValidationError('词库名称不能为空');
    const lib = getLibrary(state, libId);
    if (libId === Config.mistakeLibraryId) return;
    lib.name = title;
  }

  function allWords(state) {
    const map = new Map();
    state.libraries.forEach(function (lib) {
      (lib.words || []).forEach(function (w) {
        const key = Id.normalizeWord(w.en);
        if (!map.has(key)) map.set(key, w);
      });
    });
    return Array.from(map.values());
  }

  return {
    VALID_EN, makeWord, parseImport, createLibrary, getLibrary,
    updateWord, deleteWord, deleteLibrary, renameLibrary, allWords
  };
});
