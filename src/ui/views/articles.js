(function (root) {
  'use strict';
  const PW = root.PW = root.PW || {};
  const DOM = PW.DOM;
  const el = DOM.el;
  const W = PW.Widgets;
  const Config = PW.Config;
  const ArticleService = PW.ArticleService;

  function modeDots(progress) {
    const row = el('div', { class: 'group-dots' });
    Config.modes.forEach(function (m) {
      const done = progress.modes.indexOf(m.id) !== -1;
      row.appendChild(el('span', {
        class: 'group-dot' + (done ? ' is-done' : ''),
        title: m.name + (done ? ' · 已完成' : ' · 未完成'),
        text: done ? '✓' : String(m.id)
      }));
    });
    return row;
  }

  function articleCard(a, onclick) {
    return el('button', {
      type: 'button', class: 'article-card', onclick: onclick
    }, [
      el('div', { class: 'article-card__tag', text: a.libName + ' · ' + a.groupLabel + '（' + a.range + '）' }),
      el('div', { class: 'article-card__title', text: a.titleZh }),
      el('div', { class: 'article-card__sub', text: a.titleEn }),
      el('div', { class: 'article-card__meta', text: a.isBuiltin
        ? '正文恰好 ' + a.totalWords + ' 个单词 · 附 ' + a.words.length + ' 词中英对照 · 中英对照'
        : '收录 ' + a.totalWords + ' 词 · 文中精选 ' + a.words.length + ' 词 · 中英对照' })
    ]);
  }

  function renderList(rootNode, app) {
    const state = app.state;
    const articles = ArticleService.listArticles(state);
    const builtin = ArticleService.getBuiltinArticle();
    const header = W.header('已解锁文章', '内置 30 词范文 · 100 词一组 · 按进度加载', W.backButton(function () {
      app.openSubView('study-articles');
    }));

    rootNode.appendChild(header);

    // 内置 30 词范文
    rootNode.appendChild(el('section', { class: 'section' }, [
      el('div', { class: 'section__head' }, [
        el('h2', { class: 'section__title', text: '内置范文' }),
        el('span', { class: 'section__more', text: builtin.totalWords + ' 词' })
      ]),
      articleCard(builtin, function () {
        app.openSubView('article-detail', { libId: ArticleService.BUILTIN_ID, from: 'articles' });
      })
    ]));

    if (articles.length) {
      const list = el('div', { class: 'article-list' });
      articles.forEach(function (item) {
        list.appendChild(articleCard(item.article, function () {
          app.openSubView('article-detail', { libId: item.libId, groupIndex: item.groupIndex, from: 'articles' });
        }));
      });
      rootNode.appendChild(el('section', { class: 'section' }, [
        el('div', { class: 'section__head' }, [
          el('h2', { class: 'section__title', text: '已生成文章（' + articles.length + '）' })
        ]),
        list
      ]));
    }

    // 仅按当前词库进度自动加载分组，不一次展示全部分组
    const lib = state.libraries.find(function (l) { return l.id === app.prefs.libId; })
      || state.libraries[0];
    if (lib) {
      const all = ArticleService.getGroups(lib);
      const visible = ArticleService.getVisibleGroups(state, lib);
      if (all.length) {
        const box = el('div', { class: 'group-list' });
        visible.forEach(function (g) {
          const progress = g.progress;
          box.appendChild(el('div', { class: 'group-row' + (progress.done ? ' is-done' : '') }, [
            el('div', { class: 'group-row__main' }, [
              el('div', { class: 'group-row__title', text: g.label + ' · ' + g.range }),
              el('div', {
                class: 'group-row__sub',
                text: '共 ' + g.words.length + ' 词 · 速记已通过 ' + (progress.passedCount || 0) + ' 词 · 已完成 ' + progress.modes.length + '/5 模式'
              }),
              modeDots(progress)
            ]),
            el('div', { class: 'group-row__actions' }, [
              progress.done
                ? el('button', {
                  type: 'button', class: 'btn btn--primary btn--sm', text: '📖 读文章',
                  onclick: function () {
                    app.openSubView('article-detail', { libId: lib.id, groupIndex: g.index, from: 'articles' });
                  }
                })
                : el('button', {
                  type: 'button', class: 'btn btn--ghost btn--sm', text: '继续速记',
                  onclick: function () { app.startStudy(lib.id, app.prefs.mode || 1, { groupIndex: g.index }); }
                })
            ])
          ]));
        });
        rootNode.appendChild(el('section', { class: 'section' }, [
          el('div', { class: 'section__head' }, [
            el('h2', { class: 'section__title', text: lib.name + ' · 分组进度' }),
            el('span', { class: 'section__more', text: '已显示 ' + visible.length + ' / ' + all.length + ' 组' })
          ]),
          box,
          visible.length < all.length
            ? el('button', {
              type: 'button', class: 'btn btn--ghost btn--block sheet-more-btn', text: '加载更多分组',
              onclick: function () {
                ArticleService.loadMoreGroups(state, lib, 1);
                app.save();
                app.rerender();
              }
            })
            : null
        ]));
      }
    }
  }

  function renderDetail(rootNode, app) {
    const params = app.subParams || {};
    const libId = params.libId;
    const groupIndex = Number(params.groupIndex);
    const article = ArticleService.getArticle(app.state, libId, groupIndex);
    const back = function () {
      if (params.from === 'study-articles' || params.from === 'home') app.openSubView('study-articles');
      else app.openSubView('articles');
    };
    if (!article) {
      rootNode.appendChild(W.header('分组文章', '', W.backButton(back)));
      rootNode.appendChild(el('section', { class: 'section' }, [
        W.emptyState('📖', '文章尚未解锁', '完成该组 5 种速记模式后即可生成。')
      ]));
      return;
    }

    let view = 'both';
    const body = el('div', { class: 'article-body' });
    const tabs = el('div', { class: 'article-tabs' });
    const tabDefs = [
      { id: 'both', label: '中英对照' },
      { id: 'en', label: '仅英文' },
      { id: 'zh', label: '仅中文' }
    ];

    function paint() {
      tabs.innerHTML = '';
      tabDefs.forEach(function (t) {
        tabs.appendChild(el('button', {
          type: 'button', class: 'article-tab' + (view === t.id ? ' is-active' : ''), text: t.label,
          onclick: function () { view = t.id; paint(); }
        }));
      });
      body.innerHTML = '';
      article.paragraphs.forEach(function (p) {
        if (view === 'en' && !p.en) return;
        if (view === 'zh' && !p.zh) return;
        body.appendChild(el('div', { class: 'article-para' }, [
          (view !== 'zh') ? el('p', { class: 'article-para__en', text: p.en }) : null,
          (view !== 'en') ? el('p', { class: 'article-para__zh', text: p.zh }) : null
        ]));
      });
    }

    const copyBtn = el('button', {
      type: 'button', class: 'btn btn--ghost btn--sm', text: '复制正文',
      onclick: function () {
        const text = view === 'en'
          ? article.titleEn + '\n\n' + article.paragraphs.map(function (p) { return p.en; }).join('\n\n')
          : view === 'zh'
            ? article.titleZh + '\n\n' + article.paragraphs.map(function (p) { return p.zh; }).join('\n\n')
            : article.titleEn + ' / ' + article.titleZh + '\n\n' + article.paragraphs.map(function (p) { return p.en + '\n' + p.zh; }).join('\n\n');
        const done = function () { DOM.toast('已复制文章'); };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(done).catch(function () { DOM.toast('复制失败，请手动选择', 'error'); });
        } else {
          DOM.toast('当前环境不支持一键复制', 'error');
        }
      }
    });

    rootNode.appendChild(W.header(
      article.titleZh,
      article.libName + ' · ' + article.groupLabel + '（' + article.range + ' · ' + article.totalWords + ' 词）',
      W.backButton(back),
      copyBtn
    ));
    rootNode.appendChild(el('section', { class: 'section' }, [
      el('div', { class: 'article-hero' }, [
        el('div', { class: 'article-hero__en', text: article.titleEn }),
        el('div', { class: 'article-hero__zh', text: article.titleZh }),
        el('div', {
          class: 'article-hero__meta',
          text: article.isBuiltin
            ? '内置 30 词范文 · 正文 ' + article.totalWords + ' 个单词 · 可单独查看英文或中文'
            : '本组 5 种模式已全部完成 · 精选 ' + article.words.length + ' 个代表词'
        })
      ]),
      tabs,
      body
    ]));

    const wordGrid = el('div', { class: 'article-words' });
    article.words.forEach(function (w) {
      wordGrid.appendChild(el('div', { class: 'article-word' }, [
        el('div', { class: 'article-word__en', text: w.en }),
        el('div', { class: 'article-word__zh', text: w.zh }),
        w.pos ? el('div', { class: 'article-word__pos', text: w.pos }) : null
      ]));
    });
    rootNode.appendChild(el('section', { class: 'section' }, [
      el('div', { class: 'section__head' }, [
        el('h2', { class: 'section__title', text: '文中词汇（' + article.words.length + '）' })
      ]),
      wordGrid
    ]));

    rootNode.appendChild(el('div', { class: 'article-foot' }, el('button', {
      type: 'button', class: 'btn btn--ghost btn--block',
      text: (params.from === 'study-articles' || params.from === 'home') ? '← 返回速记文章' : '← 返回分组文章',
      onclick: back
    })));

    paint();
  }

  function render(rootNode, app) {
    if (app.subView === 'article-detail') renderDetail(rootNode, app);
    else renderList(rootNode, app);
  }

  PW.Views = PW.Views || {};
  PW.Views.Articles = { render: render, renderList: renderList, renderDetail: renderDetail };
})(typeof globalThis !== 'undefined' ? globalThis : this);
