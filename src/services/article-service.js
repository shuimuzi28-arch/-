(function (root, factory) {
  const deps = {
    Config: root.PW && root.PW.Config,
    Id: root.PW && root.PW.Id
  };
  const api = factory(deps);
  root.PW = root.PW || {};
  root.PW.ArticleService = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (deps) {
  'use strict';

  const Config = deps.Config || (typeof require === 'function' ? require('../config.js') : null);
  const Id = deps.Id || (typeof require === 'function' ? require('../utils/id.js') : null);

  const GROUP_SIZE = (Config && Config.groupSize) || 100;
  const ALL_MODES = [1, 2, 3, 4, 5];
  const BUILTIN_ID = 'builtin-30';

  // 内置 30 词范文：正文恰好 30 个英文单词，且每词均在文末词汇表中收录
  const BUILTIN_ARTICLE = {
    id: BUILTIN_ID,
    titleEn: 'The Quiet Garden',
    titleZh: '安静的花园',
    libName: '内置范文',
    groupLabel: '30 词短文',
    range: '1–30',
    totalWords: 30,
    isBuiltin: true,
    paragraphs: [
      {
        en: 'Morning sunlight wakes this quiet garden. One curious child carries a wicker basket, gathers ripe apples, and shares them with an elderly neighbor.',
        zh: '清晨的阳光唤醒了这座安静的花园。一个好奇的孩子提着柳条篮，摘下成熟的苹果，把它们分给一位年长的邻居。'
      },
      {
        en: 'Both laugh beneath leafy branches, feeling joyful.',
        zh: '两人在枝叶下笑着，心里满是欢喜。'
      }
    ],
    words: [
      { en: 'morning', zh: '清晨', pos: 'n.' },
      { en: 'sunlight', zh: '阳光', pos: 'n.' },
      { en: 'wakes', zh: '唤醒', pos: 'v.' },
      { en: 'this', zh: '这个', pos: 'pron.' },
      { en: 'quiet', zh: '安静的', pos: 'adj.' },
      { en: 'garden', zh: '花园', pos: 'n.' },
      { en: 'one', zh: '一个', pos: 'num.' },
      { en: 'curious', zh: '好奇的', pos: 'adj.' },
      { en: 'child', zh: '孩子', pos: 'n.' },
      { en: 'carries', zh: '提着', pos: 'v.' },
      { en: 'a', zh: '一个', pos: 'art.' },
      { en: 'wicker', zh: '柳条编的', pos: 'adj.' },
      { en: 'basket', zh: '篮子', pos: 'n.' },
      { en: 'gathers', zh: '采摘', pos: 'v.' },
      { en: 'ripe', zh: '成熟的', pos: 'adj.' },
      { en: 'apples', zh: '苹果', pos: 'n.' },
      { en: 'and', zh: '和', pos: 'conj.' },
      { en: 'shares', zh: '分享', pos: 'v.' },
      { en: 'them', zh: '它们', pos: 'pron.' },
      { en: 'with', zh: '和……一起', pos: 'prep.' },
      { en: 'an', zh: '一位', pos: 'art.' },
      { en: 'elderly', zh: '年长的', pos: 'adj.' },
      { en: 'neighbor', zh: '邻居', pos: 'n.' },
      { en: 'both', zh: '两者都', pos: 'pron.' },
      { en: 'laugh', zh: '大笑', pos: 'v.' },
      { en: 'beneath', zh: '在……之下', pos: 'prep.' },
      { en: 'leafy', zh: '枝叶繁茂的', pos: 'adj.' },
      { en: 'branches', zh: '树枝', pos: 'n.' },
      { en: 'feeling', zh: '感到', pos: 'v.' },
      { en: 'joyful', zh: '欢喜的', pos: 'adj.' }
    ],
    generatedAt: 0
  };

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

  function getGroups(lib) {
    if (!lib) return [];
    const words = dedupeWords(lib.words);
    const out = [];
    for (let i = 0; i < words.length; i += GROUP_SIZE) {
      const index = Math.floor(i / GROUP_SIZE);
      const slice = words.slice(i, i + GROUP_SIZE);
      out.push({
        index: index,
        start: i + 1,
        end: i + slice.length,
        words: slice,
        label: '第 ' + (index + 1) + ' 组',
        range: (i + 1) + '–' + (i + slice.length)
      });
    }
    return out;
  }

  function progressKey(libId, groupIndex) {
    return String(libId) + ':' + String(groupIndex);
  }

  function normalizeKey(en) {
    return Id ? Id.normalizeWord(en) : String(en || '').trim().toLowerCase();
  }

  function ensureMap(state, field) {
    if (!state || typeof state !== 'object') return {};
    if (!state[field] || typeof state[field] !== 'object') state[field] = {};
    return state[field];
  }

  function customList(state, libId) {
    const map = ensureMap(state, 'customGroups');
    const key = String(libId);
    if (!Array.isArray(map[key])) map[key] = [];
    return map[key];
  }

  function deletedAutoList(state, libId) {
    const map = ensureMap(state, 'deletedAutoGroups');
    const key = String(libId);
    if (!Array.isArray(map[key])) map[key] = [];
    return map[key];
  }

  function resolveWords(lib, keys) {
    const byKey = new Map();
    dedupeWords(lib && lib.words).forEach(function (w) {
      byKey.set(normalizeKey(w.en), w);
    });
    const out = [];
    const seen = new Set();
    (keys || []).forEach(function (raw) {
      const k = normalizeKey(raw);
      if (!k || seen.has(k) || !byKey.has(k)) return;
      seen.add(k);
      out.push(byKey.get(k));
    });
    return out;
  }

  // 自动分组 + 自定义分组的统一视图；自定义分组始终显示，自动分组按进度加载
  function getAllGroups(state, lib) {
    if (!lib) return [];
    const deleted = deletedAutoList(state, lib.id);
    const autos = getGroups(lib).filter(function (g) {
      return deleted.indexOf(g.start) === -1;
    }).map(function (g) {
      return Object.assign({}, g, {
        id: String(g.index),
        type: 'auto',
        custom: false,
        start: g.start
      });
    });
    const customs = customList(state, lib.id).map(function (c) {
      const words = resolveWords(lib, c.wordKeys);
      return {
        id: String(c.id),
        index: null,
        type: 'custom',
        custom: true,
        label: c.name || '自定义组',
        range: (c.fromStart ? '由自动组编辑 · ' : '自定义 · ') + words.length + ' 词',
        words: words,
        wordKeys: words.map(function (w) { return normalizeKey(w.en); }),
        createdAt: c.createdAt || 0
      };
    });
    return autos.concat(customs);
  }

  function findGroup(state, lib, groupId) {
    return getAllGroups(state, lib).find(function (g) {
      return String(g.id) === String(groupId);
    }) || null;
  }

  function refreshArticleIfDone(state, libId, groupId) {
    const p = getProgress(state, libId, groupId);
    if (!p.done) return;
    const lib = getLibrary(state, libId);
    const group = findGroup(state, lib, groupId);
    const map = ensureMap(state, 'groupProgress');
    const entry = map[progressKey(libId, groupId)];
    if (entry) {
      entry.article = group ? generateArticle(lib, group) : null;
      entry.completedAt = entry.article ? Date.now() : 0;
    }
  }

  function createGroup(state, lib, name, wordKeys) {
    if (!state || !lib) return null;
    const list = customList(state, lib.id);
    const id = 'g_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
    const cleanName = String(name || '').trim() || ('自定义组 ' + (list.length + 1));
    const keys = resolveWords(lib, wordKeys).map(function (w) { return normalizeKey(w.en); });
    const entry = { id: id, name: cleanName, wordKeys: keys, createdAt: Date.now() };
    list.push(entry);
    return findGroup(state, lib, id);
  }

  // 自动组首次编辑时转为自定义组并移除原自动组，保留原 progress key
  function toEditableGroup(state, lib, groupId) {
    const group = findGroup(state, lib, groupId);
    if (!group) return null;
    if (group.custom) return group;
    const list = customList(state, lib.id);
    const del = deletedAutoList(state, lib.id);
    if (group.start != null && del.indexOf(group.start) === -1) del.push(group.start);
    list.push({
      id: group.id,
      name: group.label,
      wordKeys: group.words.map(function (w) { return normalizeKey(w.en); }),
      fromStart: group.start,
      createdAt: Date.now()
    });
    return findGroup(state, lib, group.id);
  }

  function setGroupWords(state, lib, groupId, wordKeys) {
    const editable = toEditableGroup(state, lib, groupId);
    if (!editable) return null;
    const list = customList(state, lib.id);
    const item = list.find(function (c) { return String(c.id) === String(groupId); });
    if (!item) return null;
    item.wordKeys = resolveWords(lib, wordKeys).map(function (w) { return normalizeKey(w.en); });
    refreshArticleIfDone(state, lib.id, groupId);
    return findGroup(state, lib, groupId);
  }

  function addWordsToGroup(state, lib, groupId, wordKeys) {
    const group = findGroup(state, lib, groupId);
    if (!group) return null;
    return setGroupWords(state, lib, groupId,
      (group.wordKeys || group.words.map(function (w) { return normalizeKey(w.en); })).concat(wordKeys || []));
  }

  function removeWordsFromGroup(state, lib, groupId, wordKeys) {
    const group = findGroup(state, lib, groupId);
    if (!group) return null;
    const remove = new Set((wordKeys || []).map(normalizeKey));
    const current = group.wordKeys || group.words.map(function (w) { return normalizeKey(w.en); });
    return setGroupWords(state, lib, groupId, current.filter(function (k) { return !remove.has(k); }));
  }

  function deleteGroup(state, lib, groupId) {
    if (!state || !lib) return false;
    const group = findGroup(state, lib, groupId);
    if (!group) return false;
    const list = customList(state, lib.id);
    const idx = list.findIndex(function (c) { return String(c.id) === String(groupId); });
    if (idx !== -1) list.splice(idx, 1);
    const del = deletedAutoList(state, lib.id);
    if (group.type === 'auto' && group.start != null && del.indexOf(group.start) === -1) {
      del.push(group.start);
    }
    const map = ensureMap(state, 'groupProgress');
    delete map[progressKey(lib.id, groupId)];
    return true;
  }

  // 将速记模式的学习记录映射为分组「已通过词」覆盖，保证速记文章与速记模式记录一致
  function syncFromStudyRecords(state) {
    const unlockedGroups = [];
    if (!state || !state.studyRecords || typeof state.studyRecords !== 'object') {
      return { unlockedGroups: unlockedGroups };
    }
    const map = ensureMap(state, 'groupProgress');
    const records = state.studyRecords;
    const passedMap = new Map();
    const groupCache = new Map();

    function allowedSets(libId) {
      const lid = String(libId);
      if (groupCache.has(lid)) return groupCache.get(lid);
      const sets = new Map();
      const lib = getLibrary(state, libId);
      getAllGroups(state, lib).forEach(function (g) {
        sets.set(String(g.id), new Set(g.words.map(function (w) { return normalizeKey(w.en); })));
      });
      groupCache.set(lid, sets);
      return sets;
    }

    function collect(libId, groupId, passedKeys) {
      const allowed = allowedSets(libId).get(String(groupId));
      if (!allowed || !allowed.size) return;
      const key = progressKey(libId, groupId);
      const set = passedMap.get(key) || new Set();
      (passedKeys || []).forEach(function (raw) {
        const k = normalizeKey(raw);
        if (allowed.has(k)) set.add(k);
      });
      passedMap.set(key, set);
    }

    Object.keys(records).forEach(function (rk) {
      const rec = records[rk];
      if (!rec || !Array.isArray(rec.passedKeys) || !rec.passedKeys.length) return;
      if (rec.groupIndex != null) {
        collect(rec.libraryId, rec.groupIndex, rec.passedKeys);
      } else {
        allowedSets(rec.libraryId).forEach(function (_allowed, groupId) {
          collect(rec.libraryId, groupId, rec.passedKeys);
        });
      }
    });

    // 仅保留当前仍在学习记录中的通过覆盖；记录删除/完成后覆盖自动清空
    Object.keys(map).forEach(function (key) {
      const entry = map[key];
      if (entry && typeof entry === 'object' && 'passed' in entry && !passedMap.has(key)) {
        delete entry.passed;
      }
    });
    passedMap.forEach(function (set, key) {
      const entry = map[key] || (map[key] = { modes: [], article: null, completedAt: 0 });
      entry.passed = Array.from(set);
    });

    // 逐模式按「该模式记录自身通过的词」判断是否完成，避免跨模式串用通过记录
    Object.keys(records).forEach(function (rk) {
      const rec = records[rk];
      if (!rec || !Array.isArray(rec.passedKeys) || ALL_MODES.indexOf(Number(rec.mode)) === -1) return;
      const ownPassed = new Set(rec.passedKeys.map(normalizeKey));
      const lib = getLibrary(state, rec.libraryId);
      const groups = rec.groupIndex != null
        ? [findGroup(state, lib, rec.groupIndex)].filter(Boolean)
        : getAllGroups(state, lib);
      groups.forEach(function (g) {
        if (!g || !g.words.length) return;
        const allPassed = g.words.every(function (w) { return ownPassed.has(normalizeKey(w.en)); });
        if (!allPassed) return;
        const res = markModeComplete(state, rec.libraryId, g.id, Number(rec.mode));
        if (res.unlocked && unlockedGroups.indexOf(String(g.id)) === -1) {
          unlockedGroups.push(String(g.id));
        }
      });
    });
    return { unlockedGroups: unlockedGroups };
  }

  function getProgress(state, libId, groupIndex) {
    const map = (state && state.groupProgress) || {};
    const entry = map[progressKey(libId, groupIndex)];
    if (!entry) return { modes: [], done: false, article: null, completedAt: 0, passed: [], passedCount: 0 };
    const modes = Array.isArray(entry.modes) ? entry.modes.slice() : [];
    const passed = Array.isArray(entry.passed) ? entry.passed.slice() : [];
    return {
      modes: modes,
      done: ALL_MODES.every(function (m) { return modes.indexOf(m) !== -1; }),
      article: entry.article || null,
      completedAt: entry.completedAt || 0,
      passed: passed,
      passedCount: passed.length
    };
  }

  function firstZh(zh) {
    const text = String(zh || '').trim();
    const part = text.split(/[；;，,、/]/)[0].trim();
    return part || text || '这个词';
  }

  function classify(word) {
    const pos = String(word.pos || '').toLowerCase().replace(/\s/g, '');
    if (pos.indexOf('v.') === 0 || pos === 'v' || pos.indexOf('vt') === 0 || pos.indexOf('vi') === 0) return 'v';
    if (pos.indexOf('adj') === 0 || pos === 'a.') return 'adj';
    if (pos.indexOf('adv') === 0) return 'adv';
    if (pos.indexOf('n.') === 0 || pos === 'n') return 'n';
    return 'other';
  }

  // 从本组均匀挑选代表词，按词性配额保证文章句式丰富且覆盖全组
  function pickWords(words, target) {
    const n = target || 14;
    const list = dedupeWords(words);
    if (list.length <= n) return list;
    const buckets = { n: [], v: [], adj: [], adv: [], other: [] };
    list.forEach(function (w) { buckets[classify(w)].push(w); });
    const quota = [['n', 6], ['v', 3], ['adj', 3], ['adv', 1], ['other', 1]];
    const picked = [];
    const used = new Set();
    quota.forEach(function (pair) {
      const bucket = buckets[pair[0]];
      if (!bucket.length) return;
      for (let k = 0; k < pair[1] && picked.length < n; k += 1) {
        const idx = Math.floor(k * bucket.length / pair[1]);
        const w = bucket[idx];
        if (!w || used.has(w.en)) continue;
        used.add(w.en);
        picked.push(w);
      }
    });
    // 不足时从整组按步长补齐
    const step = Math.max(1, Math.floor(list.length / n));
    for (let i = 0; i < list.length && picked.length < n; i += step) {
      const w = list[i];
      if (!used.has(w.en)) {
        used.add(w.en);
        picked.push(w);
      }
    }
    return picked.sort(function (a, b) { return list.indexOf(a) - list.indexOf(b); });
  }

  const FRAMES = [
    {
      titleEn: 'A Day with New Words', titleZh: '与生词同行的一天',
      openingEn: 'Today we opened {groupEn} of {libEn} and followed the words into a small story.',
      openingZh: '今天我们翻开《{libZh}》的{groupZh}，跟着这些词走进一个小故事。',
      bridgeEn: 'Then the scene grew wider, and more words found their places.',
      bridgeZh: '接着画面渐渐展开，更多的词也找到了自己的位置。',
      closingEn: 'By the end of the day, these words were no longer strange. They had become part of our own little story.',
      closingZh: '一天结束时，这些词不再陌生，它们已经成了我们自己的小故事的一部分。'
    },
    {
      titleEn: 'Notes from a Small Journey', titleZh: '一段小小旅程的笔记',
      openingEn: 'Every group of words can become a scene. In {groupEn} of {libEn}, we found our starting point.',
      openingZh: '每一组词都能变成一个场景。在《{libZh}》的{groupZh}里，我们找到了起点。',
      bridgeEn: 'As we walked on, each new word added a detail to the path.',
      bridgeZh: '一路向前，每个新词都为这条路添上一处细节。',
      closingEn: 'We closed the notebook with a smile, knowing that these words would stay with us.',
      closingZh: '我们合上笔记本，心里带着笑意，知道这些词会一直陪着我们。'
    },
    {
      titleEn: 'The Notebook of Discoveries', titleZh: '发现笔记',
      openingEn: 'Learning is easier when words are woven together. Here is {groupEn} of {libEn} in one connected passage.',
      openingZh: '把词串联起来，学习就变得轻松。下面是用《{libZh}》{groupZh}写成的连贯短文。',
      bridgeEn: 'Something unexpected happened next, and the story took a new turn.',
      bridgeZh: '接下来发生了意想不到的事，故事有了新的转折。',
      closingEn: 'One passage is only the beginning. These words will return again and again in our reading.',
      closingZh: '一篇短文只是开始，这些词还会在今后的阅读里一次次出现。'
    },
    {
      titleEn: 'Stories Built from Vocabulary', titleZh: '由词汇写成的故事',
      openingEn: 'We gathered {groupEn} of {libEn} and gave every word a role to play.',
      openingZh: '我们收集了《{libZh}》的{groupZh}，让每个词都在故事里担当一个角色。',
      bridgeEn: 'The middle of the story brought the words even closer together.',
      bridgeZh: '故事的中段让这些词彼此靠得更近。',
      closingEn: 'When the last sentence ends, the vocabulary begins to feel familiar and alive.',
      closingZh: '读到最后一句时，这些词汇已变得熟悉而鲜活。'
    }
  ];

  // 以「词汇故事」体裁串联：英文纯英文，中文释义用引号承接，避免词性/量词搭配错误
  const PATTERNS = {
    n: [
      { en: 'We first met "{en}" on our way and kept it in mind.', zh: '我们在路上先遇到「{zh}」，并把它记在心里。' },
      { en: 'Then "{en}" appeared again, giving the story a clear detail.', zh: '接着「{zh}」再次出现，为故事添上一处清晰的细节。' },
      { en: 'We wrote "{en}" in our notebook with a small sketch beside it.', zh: '我们把「{zh}」写进笔记本，还在旁边画了一幅小图。' },
      { en: 'Every time "{en}" came up, we understood the scene a little better.', zh: '每当「{zh}」出现，我们就把画面理解得更清楚一点。' },
      { en: 'By evening, "{en}" felt as familiar as an old friend.', zh: '到了傍晚，「{zh}」已像老朋友一样熟悉。' }
    ],
    v: [
      { en: 'We tried to understand "{en}" by acting it out together.', zh: '我们一起用动作表演，试着理解「{zh}」。' },
      { en: 'It became easier to use "{en}" once we heard it in a sentence.', zh: '在句子里听到「{zh}」之后，用它就不难了。' },
      { en: 'She showed us how to use "{en}" step by step.', zh: '她一步一步教我们怎么用「{zh}」。' },
      { en: 'We practiced "{en}" until it felt natural.', zh: '我们反复练习「{zh}」，直到它变得自然。' }
    ],
    adj: [
      { en: 'We described the morning with the word "{en}".', zh: '我们用「{zh}」这个词来形容清晨。' },
      { en: 'The scene matched "{en}" perfectly.', zh: '眼前的画面与「{zh}」十分契合。' },
      { en: 'Everyone agreed that "{en}" was the right word for that moment.', zh: '大家都认为「{zh}」正是形容那一刻的词。' },
      { en: 'We kept "{en}" in mind while reading the last page.', zh: '读最后一页时，我们仍记着「{zh}」。' }
    ],
    adv: [
      { en: 'We practiced saying "{en}" slowly and clearly.', zh: '我们慢慢而清晰地练习说「{zh}」。' },
      { en: 'The word "{en}" helped us describe how the action happened.', zh: '「{zh}」这个词帮我们描述了动作是怎样发生的。' }
    ],
    other: [
      { en: 'We also noticed "{en}" in our reading today.', zh: '今天阅读时，我们还留意到「{zh}」。' },
      { en: 'The word "{en}" connected the sentences smoothly.', zh: '「{zh}」这个词把句子自然地连了起来。' }
    ]
  };

  function fill(template, word, variant) {
    const zh = firstZh(word.zh);
    const p = PATTERNS[classify(word)];
    const item = p[variant % p.length];
    return {
      en: item.en.replace('{en}', word.en),
      zh: item.zh.replace('{zh}', zh),
      word: word.en,
      meaning: zh
    };
  }

  function generateArticle(lib, group) {
    if (!lib || !group || !group.words || !group.words.length) return null;
    const frame = FRAMES[group.index % FRAMES.length];
    const picked = pickWords(group.words, 14);
    const counters = { n: 0, v: 0, adj: 0, adv: 0, other: 0 };
    const sentences = picked.map(function (w) {
      const type = classify(w);
      const sentence = fill(frame, w, counters[type]++);
      sentence.pos = type;
      return sentence;
    });
    const split = Math.max(3, Math.round(sentences.length / 2));

    const ctx = {
      groupEn: 'Group ' + (group.index + 1),
      groupZh: group.label,
      libEn: 'this word list',
      libZh: lib.name || '词库'
    };
    function wrap(text) {
      return text
        .replace('{groupEn}', ctx.groupEn)
        .replace('{groupZh}', ctx.groupZh)
        .replace('{libEn}', ctx.libEn)
        .replace('{libZh}', ctx.libZh);
    }

    const paragraphs = [
      {
        en: wrap(frame.openingEn),
        zh: wrap(frame.openingZh)
      },
      {
        en: sentences.slice(0, split).map(function (s) { return s.en; }).join(' '),
        zh: sentences.slice(0, split).map(function (s) { return s.zh; }).join('')
      },
      {
        en: wrap(frame.bridgeEn) + ' ' + sentences.slice(split).map(function (s) { return s.en; }).join(' '),
        zh: wrap(frame.bridgeZh) + sentences.slice(split).map(function (s) { return s.zh; }).join('')
      },
      {
        en: wrap(frame.closingEn),
        zh: wrap(frame.closingZh)
      }
    ];

    return {
      titleEn: frame.titleEn,
      titleZh: frame.titleZh,
      libName: ctx.libZh,
      groupLabel: ctx.groupZh,
      range: group.range,
      totalWords: group.words.length,
      paragraphs: paragraphs,
      words: sentences.map(function (s) {
        const w = picked.find(function (x) { return x.en === s.word; });
        return { en: s.word, zh: s.meaning, pos: (w && w.pos) || '' };
      }),
      generatedAt: Date.now()
    };
  }

  function getLibrary(state, libId) {
    return (state.libraries || []).find(function (l) { return l.id === libId; }) || null;
  }

  function markModeComplete(state, libId, groupIndex, mode) {
    const m = Number(mode);
    if (ALL_MODES.indexOf(m) === -1) return { unlocked: false, article: null };
    const map = ensureMap(state, 'groupProgress');
    const key = progressKey(libId, groupIndex);
    const entry = map[key] || { modes: [], article: null, completedAt: 0 };
    const hadArticle = !!entry.article;
    if (entry.modes.indexOf(m) === -1) entry.modes.push(m);
    entry.modes.sort(function (a, b) { return a - b; });

    const done = ALL_MODES.every(function (x) { return entry.modes.indexOf(x) !== -1; });
    let unlocked = false;
    if (done && !hadArticle) {
      const lib = getLibrary(state, libId);
      const group = findGroup(state, lib, groupIndex);
      entry.article = group ? generateArticle(lib, group) : null;
      entry.completedAt = Date.now();
      unlocked = !!entry.article;
    }
    entry.updatedAt = Date.now();
    map[key] = entry;
    return { unlocked: unlocked, article: entry.article, progress: getProgress(state, libId, groupIndex) };
  }

  // 会话结束时按实际覆盖的词，标记对应分组与模式
  function markFromSession(state, session) {
    if (!session || !session.libraryId) return { unlockedGroups: [] };
    const covered = new Set();
    // 3 秒门禁：仅统计通过的词，超时/失败词不计入分组完成
    const keys = Array.isArray(session.passedKeys) ? session.passedKeys : (session.coveredKeys || []);
    keys.forEach(function (k) { covered.add(String(k)); });
    const lib = getLibrary(state, session.libraryId);
    const unlockedGroups = [];

    if (session.groupIndex != null) {
      // 3 秒门禁：分组内所有词均通过后，该模式才算完成
      const group = findGroup(state, lib, session.groupIndex);
      const allPassed = group && group.words.length > 0 && group.words.every(function (w) {
        return covered.has(Id.normalizeWord(w.en));
      });
      if (!allPassed) return { unlockedGroups: unlockedGroups };
      const res = markModeComplete(state, session.libraryId, session.groupIndex, session.mode);
      if (res.unlocked) unlockedGroups.push(session.groupIndex);
      return { unlockedGroups: unlockedGroups };
    }
    if (!lib || !covered.size) return { unlockedGroups: unlockedGroups };

    getAllGroups(state, lib).forEach(function (group) {
      const complete = group.words.length > 0 && group.words.every(function (w) {
        return covered.has(Id.normalizeWord(w.en));
      });
      if (!complete) return;
      const res = markModeComplete(state, session.libraryId, group.id, session.mode);
      if (res.unlocked) unlockedGroups.push(group.id);
    });
    return { unlockedGroups: unlockedGroups };
  }

  function listArticles(state) {
    const map = (state && state.groupProgress) || {};
    const out = [];
    Object.keys(map).forEach(function (key) {
      const entry = map[key];
      if (!entry || !entry.article) return;
      const parts = key.split(':');
      out.push({
        libId: parts[0],
        groupIndex: /^\d+$/.test(parts[1]) ? Number(parts[1]) : parts[1],
        article: entry.article,
        completedAt: entry.completedAt || 0
      });
    });
    return out.sort(function (a, b) { return b.completedAt - a.completedAt; });
  }

  function getBuiltinArticle() {
    return BUILTIN_ARTICLE;
  }

  function getArticle(state, libId, groupIndex) {
    if (libId === BUILTIN_ID) return BUILTIN_ARTICLE;
    return getProgress(state, libId, groupIndex).article;
  }

  // 自动组按进度加载：已开始/完成的组 + 下一组，随进度推进自动递增；extra 为手动额外加载组数
  function getVisibleCount(state, lib, extra) {
    const all = getGroups(lib);
    if (!all.length) return 0;
    let active = -1;
    for (let i = 0; i < all.length; i += 1) {
      const p = getProgress(state, lib.id, i);
      if (p.modes.length > 0) active = i;
    }
    const ex = extra == null ? getExtra(state, lib && lib.id) : extra;
    const count = Math.max(1, active + 2) + Math.max(0, Number(ex) || 0);
    return Math.min(all.length, count);
  }

  function getExtra(state, libId) {
    const map = (state && state.groupExtra) || {};
    return Math.max(0, Number(map[String(libId)]) || 0);
  }

  function loadMoreGroups(state, lib, step) {
    if (!state || !lib) return 0;
    if (!state.groupExtra || typeof state.groupExtra !== 'object') state.groupExtra = {};
    const all = getGroups(lib).length;
    const auto = getVisibleCount(state, lib, 0);
    const cur = getExtra(state, lib.id);
    const next = Math.min(Math.max(0, all - auto), cur + (step || 1));
    state.groupExtra[String(lib.id)] = next;
    return next;
  }

  function getVisibleGroups(state, lib, extra) {
    const ex = extra == null ? getExtra(state, lib && lib.id) : extra;
    const autoLimit = getVisibleCount(state, lib, ex);
    let autoSeen = 0;
    return getAllGroups(state, lib).filter(function (g) {
      if (g.custom) return true;
      if (autoSeen >= autoLimit) return false;
      autoSeen += 1;
      return true;
    }).map(function (g) {
      return Object.assign({}, g, { progress: getProgress(state, lib.id, g.id) });
    });
  }

  return {
    GROUP_SIZE: GROUP_SIZE,
    ALL_MODES: ALL_MODES,
    BUILTIN_ID: BUILTIN_ID,
    getGroups: getGroups,
    getAllGroups: getAllGroups,
    findGroup: findGroup,
    createGroup: createGroup,
    deleteGroup: deleteGroup,
    setGroupWords: setGroupWords,
    addWordsToGroup: addWordsToGroup,
    removeWordsFromGroup: removeWordsFromGroup,
    toEditableGroup: toEditableGroup,
    getProgress: getProgress,
    syncFromStudyRecords: syncFromStudyRecords,
    getBuiltinArticle: getBuiltinArticle,
    getArticle: getArticle,
    getExtra: getExtra,
    loadMoreGroups: loadMoreGroups,
    getVisibleCount: getVisibleCount,
    getVisibleGroups: getVisibleGroups,
    generateArticle: generateArticle,
    markModeComplete: markModeComplete,
    markFromSession: markFromSession,
    listArticles: listArticles,
    pickWords: pickWords
  };
});
