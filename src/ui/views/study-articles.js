(function (root) {
  'use strict';
  const PW = root.PW = root.PW || {};
  const DOM = PW.DOM;
  const el = DOM.el;
  const W = PW.Widgets;
  const Config = PW.Config;
  const AS = PW.ArticleService;

  const PAGE_SIZE = 80;

  function backTo(app) {
    app.navigate('home');
  }

  function modeDots(progress) {
    const row = el('div', { class: 'group-dots' });
    Config.modes.forEach(function (m) {
      const done = progress.modes.indexOf(m.id) !== -1;
      row.appendChild(el('span', {
        class: 'group-dot' + (done ? ' is-done' : ''),
        text: done ? '✓' : String(m.id)
      }));
    });
    return row;
  }

  function selectedLib(app) {
    const libs = app.state.libraries.filter(function (l) { return l.id !== Config.mistakeLibraryId; });
    const found = libs.find(function (l) { return l.id === app.prefs.libId; });
    const lib = found || libs[0] || null;
    if (lib) app.prefs.libId = lib.id;
    return lib;
  }

  function render(rootNode, app) {
    const builtin = AS.getBuiltinArticle();
    const lib = selectedLib(app);

    rootNode.appendChild(W.header('速记文章', '分组管理 · 内置范文 · 按进度加载',
      W.backButton(function () { backTo(app); })));

    rootNode.appendChild(el('section', { class: 'section' }, [
      el('div', { class: 'section__head' }, [
        el('h2', { class: 'section__title', text: '内置范文' }),
        el('span', { class: 'section__more', text: builtin.totalWords + ' 词 · 无需解锁' })
      ]),
      el('button', {
        type: 'button', class: 'article-card',
        onclick: function () {
          app.openSubView('article-detail', { libId: AS.BUILTIN_ID, from: 'study-articles' });
        }
      }, [
        el('div', { class: 'article-card__tag', text: builtin.libName + ' · ' + builtin.groupLabel + '（' + builtin.range + '）' }),
        el('div', { class: 'article-card__title', text: builtin.titleZh }),
        el('div', { class: 'article-card__sub', text: builtin.titleEn }),
        el('div', { class: 'article-card__meta', text: '正文恰好 ' + builtin.totalWords + ' 个单词 · 中英对照' })
      ])
    ]));

    if (!lib) {
      rootNode.appendChild(el('section', { class: 'section' }, [
        W.emptyState('📚', '暂无可用词库', '请先在首页导入词库。')
      ]));
      return;
    }

    // 词库切换条
    const tabs = el('div', { class: 'lib-tabs' });
    app.state.libraries.forEach(function (item) {
      if (item.id === Config.mistakeLibraryId) return;
      tabs.appendChild(el('button', {
        type: 'button',
        class: 'lib-tab' + (item.id === lib.id ? ' is-active' : ''),
        text: item.name,
        onclick: function () {
          app.prefs.libId = item.id;
          app.save();
          app.rerender();
        }
      }));
    });

    const all = AS.getAllGroups(app.state, lib);
    const visible = AS.getVisibleGroups(app.state, lib);
    const list = el('div', { class: 'group-list' });
    visible.forEach(function (g) {
      list.appendChild(groupRow(app, lib, g));
    });

    rootNode.appendChild(el('section', { class: 'section' }, [
      el('div', { class: 'section__head' }, [
        el('h2', { class: 'section__title', text: '分组 · ' + lib.name }),
        el('button', {
          type: 'button', class: 'text-btn', text: '＋ 新建分组',
          onclick: function () { showCreateSheet(app, lib); }
        })
      ]),
      tabs,
      el('p', { class: 'section__desc', text: '100 词自动分组，按进度加载；可新建分组、删除分组，并为每组单独增删单词。' }),
      list,
      visible.length < all.length
        ? el('button', {
          type: 'button', class: 'btn btn--ghost btn--block sheet-more-btn',
          text: '加载更多分组（已显示 ' + visible.length + ' / ' + all.length + '）',
          onclick: function () {
            AS.loadMoreGroups(app.state, lib, 1);
            app.save();
            app.rerender();
          }
        })
        : null
    ]));
  }

  function groupRow(app, lib, g) {
    const p = g.progress;
    const count = g.words.length;
    const hasRecord = !!(app.state.studyRecords &&
      app.state.studyRecords[PW.StudyService.recordKey(lib.id, app.prefs.mode, g.id)]);
    const actions = el('div', { class: 'group-actions' }, [
      p.done
        ? el('button', {
          type: 'button', class: 'btn btn--primary btn--sm', text: '📖 读文章',
          onclick: function () {
            app.openSubView('article-detail', { libId: lib.id, groupIndex: g.id, from: 'study-articles' });
          }
        })
        : el('button', {
          type: 'button', class: 'btn btn--ghost btn--sm', text: hasRecord ? '▶ 继续速记' : '速记本组',
          onclick: function () {
            if (!count) { DOM.toast('请先为本组添加单词', 'error'); return; }
            app.startStudy(lib.id, app.prefs.mode, { groupIndex: g.id });
          }
        }),
      el('button', {
        type: 'button', class: 'btn btn--ghost btn--sm', text: '✎ 选词',
        onclick: function () { showWordPicker(app, lib, g.id); }
      }),
      el('button', {
        type: 'button', class: 'icon-btn icon-btn--danger', title: '删除分组', text: '🗑',
        onclick: function () {
          DOM.confirmDialog('删除分组',
            '确定删除「' + g.label + '」？组内单词不会被删除，该组的速记进度与文章会一并清除。',
            '删除', true).then(function (ok) {
            if (!ok) return;
            AS.deleteGroup(app.state, lib, g.id);
            app.save();
            app.rerender();
            DOM.toast('已删除分组');
          });
        }
      })
    ]);

    return el('div', { class: 'group-row group-row--manage' + (p.done ? ' is-done' : '') }, [
      el('div', { class: 'group-row__main' }, [
        el('div', { class: 'group-row__title', text: g.label + ' · ' + g.range }),
        el('div', {
          class: 'group-row__sub',
          text: '共 ' + count + ' 词 · 速记已通过 ' + (p.passedCount || 0) + ' 词 · 已完成 ' + p.modes.length + '/5 模式'
        }),
        modeDots(p)
      ]),
      actions
    ]);
  }

  function showCreateSheet(app, lib) {
    const customCount = (app.state.customGroups && app.state.customGroups[String(lib.id)] || []).length;
    const input = el('input', {
      class: 'input', type: 'text', maxlength: 24,
      value: '自定义组 ' + (customCount + 1), placeholder: '给新分组起个名字'
    });
    const content = el('div', { class: 'sheet-body' }, [
      el('div', { class: 'sheet-head' }, [
        el('h3', { class: 'sheet-title', text: '新建分组' }),
        el('button', { type: 'button', class: 'sheet-close', text: '✕', onclick: DOM.closeSheet })
      ]),
      el('p', { class: 'sheet-desc', text: '创建后可立即从「' + lib.name + '」中挑选单词加入本组。' }),
      input,
      el('div', { class: 'sheet-actions' }, [
        el('button', { type: 'button', class: 'btn btn--ghost', text: '取消', onclick: DOM.closeSheet }),
        el('button', {
          type: 'button', class: 'btn btn--primary', text: '创建并选词',
          onclick: function () {
            const g = AS.createGroup(app.state, lib, input.value, []);
            if (!g) return;
            app.save();
            app.rerender();
            showWordPicker(app, lib, g.id);
          }
        })
      ])
    ]);
    DOM.openSheet(content);
  }

  function showWordPicker(app, lib, groupId) {
    let query = '';
    let limit = PAGE_SIZE;
    const group = AS.findGroup(app.state, lib, groupId);
    if (!group) return;

    const words = (lib.words || []).slice();
    const countNode = el('div', { class: 'picker-count' });
    const list = el('div', { class: 'picker-list' });
    const moreWrap = el('div', { class: 'picker-more' });
    const search = el('input', {
      class: 'input', type: 'search', placeholder: '搜索英文或中文释义',
      oninput: function (ev) {
        query = String((ev && ev.target ? ev.target.value : search.value) || '').trim().toLowerCase();
        limit = PAGE_SIZE;
        paint();
      }
    });

    function currentKeys() {
      const g = AS.findGroup(app.state, lib, groupId);
      return new Set(g ? (g.wordKeys || []) : []);
    }

    function toggleWord(en, selected) {
      if (selected) AS.removeWordsFromGroup(app.state, lib, groupId, [en]);
      else AS.addWordsToGroup(app.state, lib, groupId, [en]);
      app.save();
      app.rerender();
      paint();
    }

    function filteredWords() {
      if (!query) return words;
      return words.filter(function (w) {
        return String(w.en).toLowerCase().indexOf(query) !== -1
          || String(w.zh).indexOf(query) !== -1;
      });
    }

    function paint() {
      const keys = currentKeys();
      const filtered = filteredWords();
      countNode.textContent = '本组已选 ' + keys.size + ' 词 · 词库共 ' + words.length + ' 词'
        + (query ? ' · 匹配 ' + filtered.length + ' 词' : '');
      list.innerHTML = '';
      filtered.slice(0, limit).forEach(function (w) {
        const on = keys.has(String(w.en).toLowerCase());
        list.appendChild(el('button', {
          type: 'button',
          class: 'picker-row' + (on ? ' is-on' : ''),
          onclick: function () { toggleWord(w.en, on); }
        }, [
          el('span', { class: 'picker-check', text: on ? '✓' : '' }),
          el('span', { class: 'picker-en', text: w.en }),
          el('span', { class: 'picker-zh', text: w.zh }),
          el('span', { class: 'picker-emoji', text: w.emoji || '✨' })
        ]));
      });
      moreWrap.innerHTML = '';
      if (filtered.length > limit) {
        moreWrap.appendChild(el('button', {
          type: 'button', class: 'btn btn--ghost btn--block',
          text: '显示更多（' + Math.min(limit, filtered.length) + ' / ' + filtered.length + '）',
          onclick: function () { limit += PAGE_SIZE; paint(); }
        }));
      }
    }

    const content = el('div', { class: 'sheet-body' }, [
      el('div', { class: 'sheet-head' }, [
        el('h3', { class: 'sheet-title', text: '选词 · ' + group.label }),
        el('button', { type: 'button', class: 'sheet-close', text: '✕', onclick: DOM.closeSheet })
      ]),
      countNode,
      search,
      el('div', { class: 'picker-tools' }, [
        el('button', {
          type: 'button', class: 'text-btn', text: '清空本组',
          onclick: function () {
            AS.setGroupWords(app.state, lib, groupId, []);
            app.save();
            app.rerender();
            paint();
          }
        }),
        el('button', {
          type: 'button', class: 'text-btn', text: '全选前 ' + Math.min(limit, filteredWords().length) + ' 词',
          onclick: function () {
            AS.addWordsToGroup(app.state, lib, groupId,
              filteredWords().slice(0, limit).map(function (w) { return w.en; }));
            app.save();
            app.rerender();
            paint();
          }
        })
      ]),
      list,
      moreWrap,
      el('button', {
        type: 'button', class: 'btn btn--primary btn--block', text: '完成',
        onclick: function () { DOM.closeSheet(); app.rerender(); }
      })
    ]);
    DOM.openSheet(content);
    paint();
  }

  PW.Views = PW.Views || {};
  PW.Views.StudyArticles = { render: render, showWordPicker: showWordPicker };
})(typeof globalThis !== 'undefined' ? globalThis : this);
