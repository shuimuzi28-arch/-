(function (root) {
  'use strict';
  const PW = root.PW = root.PW || {};
  const DOM = PW.DOM;
  const el = DOM.el;
  const W = PW.Widgets;
  const LS = PW.LibraryService;
  const ImageService = PW.ImageService;

  function render(rootNode, app) {
    const sub = app.subView;
    if (sub === 'import') return renderImport(rootNode, app);
    if (sub === 'lib-detail') return renderDetail(rootNode, app, app.subParams.libId);
    return renderList(rootNode, app);
  }

  function libCard(lib, app) {
    const style = app.state.settings.imageStyle;
    return el('div', {
      class: 'lib-card',
      onclick: function () { app.openSubView('lib-detail', { libId: lib.id }); }
    }, [
      W.libCover(lib, style),
      el('div', { class: 'lib-card__body' }, [
        el('div', { class: 'lib-card__name', text: lib.name }),
        el('div', { class: 'lib-card__desc', text: lib.desc || '' }),
        el('div', { class: 'lib-card__meta' }, [
          el('span', { class: 'pill pill--primary', text: (lib.words || []).length + ' 词' }),
          lib.builtin ? el('span', { class: 'pill', text: '内置' }) : el('span', { class: 'pill pill--coral', text: '自定义' })
        ])
      ]),
      el('button', {
        type: 'button', class: 'btn btn--soft btn--sm', text: '速记',
        onclick: function (ev) {
          ev.stopPropagation();
          app.startStudy(lib.id, app.prefs.mode);
        }
      })
    ]);
  }

  function renderList(rootNode, app) {
    const builtins = app.state.libraries.filter(function (l) { return l.builtin; });
    const customs = app.state.libraries.filter(function (l) { return !l.builtin; });
    const total = app.state.libraries.reduce(function (n, l) { return n + l.words.length; }, 0);

    rootNode.appendChild(W.header('词库', '内置 ' + builtins.length + ' 套 · 共 ' + total + ' 词', null,
      el('button', { type: 'button', class: 'btn btn--primary btn--sm', text: '＋ 导入词库',
        onclick: function () { app.openSubView('import'); } })
    ));

    rootNode.appendChild(el('section', { class: 'section' }, [
      el('div', { class: 'section__head' }, [el('h2', { class: 'section__title', text: '内置词库' })]),
      el('div', { class: 'lib-list' }, builtins.map(function (l) { return libCard(l, app); }))
    ]));

    rootNode.appendChild(el('section', { class: 'section' }, [
      el('div', { class: 'section__head' }, [el('h2', { class: 'section__title', text: '我的导入词库' })]),
      customs.length
        ? el('div', { class: 'lib-list' }, customs.map(function (l) { return libCard(l, app); }))
        : W.emptyState('📥', '还没有导入自己的词库',
          '支持 CSV / TXT / JSON，或直接粘贴「单词 中文」列表；导入后会自动为每个词匹配含义图片。',
          el('button', { type: 'button', class: 'btn btn--soft btn--sm', text: '立即导入',
            onclick: function () { app.openSubView('import'); } }))
    ]));
  }

  function renderDetail(rootNode, app, libId) {
    let lib;
    try {
      lib = LS.getLibrary(app.state, libId);
    } catch (err) {
      DOM.toast(err.message, 'error');
      app.openSubView(null);
      return;
    }
    const style = app.state.settings.imageStyle;
    let keyword = '';
    let limit = 60;

    const searchInput = el('input', { type: 'search', placeholder: '搜索英文或中文释义…' });
    const listHost = el('div', { class: 'word-list' });

    function drawList() {
      listHost.innerHTML = '';
      const kw = keyword.trim().toLowerCase();
      const filtered = kw
        ? lib.words.filter(function (w) {
          return w.en.toLowerCase().indexOf(kw) !== -1 || (w.zh || '').toLowerCase().indexOf(kw) !== -1;
        })
        : lib.words;
      if (!filtered.length) {
        listHost.appendChild(W.emptyState('🔍', '没有匹配的单词', '换个关键词试试，或点击右上角导入自己的词库'));
        return;
      }
      filtered.slice(0, limit).forEach(function (w) {
        listHost.appendChild(W.wordRow(w, {
          style: style,
          onEdit: function (word) { W.editWord(app, libId, word); },
          onEditEmoji: function (word, img) { W.editEmoji(app, libId, word, img); },
          onUploadImage: function (word, img) { W.uploadImage(app, libId, word, img); },
          onDelete: function (word) { W.confirmDeleteWord(app, libId, word); }
        }));
      });
      if (filtered.length > limit) {
        listHost.appendChild(el('button', {
          type: 'button', class: 'btn btn--ghost btn--block btn--sm',
          text: '加载更多（剩余 ' + (filtered.length - limit) + ' 词）',
          onclick: function () { limit += 60; drawList(); }
        }));
      }
    }

    searchInput.addEventListener('input', function () {
      keyword = searchInput.value;
      limit = 60;
      drawList();
    });

    const right = el('button', {
      type: 'button', class: 'btn btn--primary btn--sm', text: '开始速记',
      onclick: function () { app.startStudy(libId, app.prefs.mode); }
    });

    rootNode.classList.add('view-root--full');
    rootNode.appendChild(W.header('', '',
      el('div', { style: 'display:flex;align-items:center;gap:10px;min-width:0' }, [
        W.backButton(function () { app.openSubView(null); }),
        el('div', { style: 'min-width:0' }, [
          el('h1', { class: 'topbar__title', style: 'font-size:18px', text: lib.name }),
          el('p', { class: 'topbar__sub', text: lib.words.length + ' 词 · 点图片可换配图' })
        ])
      ]),
      right
    ));

    rootNode.appendChild(el('div', { class: 'field', style: 'margin-top:6px' }, [
      el('div', { class: 'search-box' }, [el('span', { text: '🔍' }), searchInput])
    ]));

    if (!lib.builtin) {
      rootNode.appendChild(el('div', { style: 'display:flex;gap:8px;margin-bottom:12px' }, [
        el('button', {
          type: 'button', class: 'btn btn--ghost btn--sm', text: '✏️ 重命名',
          onclick: function () { renameLibrary(app, lib); }
        }),
        el('button', {
          type: 'button', class: 'btn btn--ghost btn--sm', text: '🗑️ 删除词库',
          onclick: function () {
            DOM.confirmDialog('删除词库', '删除「' + lib.name + '」后无法恢复，已加入修改词库的单词不受影响。', '删除', true)
              .then(function (ok) {
                if (!ok) return;
                LS.deleteLibrary(app.state, libId);
                app.save();
                app.openSubView(null);
                DOM.toast('词库已删除');
              });
          }
        })
      ]));
    }

    drawList();
    rootNode.appendChild(listHost);
  }

  function renameLibrary(app, lib) {
    const content = el('div', { class: 'sheet-body' }, [
      el('h3', { class: 'sheet-title', text: '重命名词库' }),
      el('div', { class: 'field' }, [
        el('input', { class: 'input', id: 'rename-input', value: lib.name, maxlength: 30 })
      ]),
      el('div', { class: 'sheet-actions' }, [
        el('button', { type: 'button', class: 'btn btn--ghost', text: '取消', onclick: DOM.closeSheet }),
        el('button', {
          type: 'button', class: 'btn btn--primary', text: '保存',
          onclick: function () {
            const name = DOM.$('#rename-input').value.trim();
            if (!name) return DOM.toast('请输入名称');
            LS.renameLibrary(app.state, lib.id, name);
            app.save();
            DOM.closeSheet();
            app.rerender();
            DOM.toast('已重命名');
          }
        })
      ])
    ]);
    DOM.openSheet(content);
  }

  function renderImport(rootNode, app) {
    const fileInput = el('input', { type: 'file', accept: '.csv,.txt,.json,text/plain,application/json', style: 'display:none' });
    const nameInput = el('input', { class: 'input', placeholder: '例如：我的高频词 / 雅思核心 500', maxlength: 30 });
    const textArea = el('textarea', { class: 'textarea', placeholder: 'apple 苹果\nabandon 放弃；抛弃\nhappy,开心的,/ˈhæpi/,adj.' });
    const previewHost = el('div', {});
    let parsed = [];

    document.body.appendChild(fileInput);
    const cleanup = function () { if (fileInput.parentNode) fileInput.parentNode.removeChild(fileInput); };
    app.onSubViewCleanup = cleanup;

    fileInput.addEventListener('change', function () {
      const file = fileInput.files && fileInput.files[0];
      if (!file) return;
      if (!nameInput.value.trim()) nameInput.value = file.name.replace(/\.[^.]+$/, '');
      const reader = new FileReader();
      reader.onload = function () {
        textArea.value = String(reader.result || '');
        DOM.toast('文件已读取，点击「解析并预览」继续');
      };
      reader.readAsText(file, 'utf-8');
    });

    function showPreview() {
      try {
        const res = LS.parseImport(textArea.value, fileInput.files && fileInput.files[0] ? fileInput.files[0].name : '');
        parsed = res.words;
        previewHost.innerHTML = '';
        const rows = el('div', { class: 'preview-list' });
        parsed.slice(0, 30).forEach(function (w) {
          const img = el('img', { src: ImageService.getImage(w, { style: app.state.settings.imageStyle }), alt: w.en, title: '点击更换图像' });
          img.addEventListener('click', function () {
            W.openEmojiPicker(w.emoji, function (emoji) {
              w.emoji = emoji;
              const mapped = PW.SemanticMap.mapWord(w.en, w.zh, emoji);
              w.scene = mapped.scene;
              w.customImage = '';
              img.src = ImageService.getImage(w, { style: app.state.settings.imageStyle });
            });
          });
          rows.appendChild(el('div', { class: 'preview-row' }, [
            img,
            el('div', { style: 'flex:1;min-width:0' }, [
              el('div', { style: 'font-weight:800;font-size:13px', text: w.en }),
              el('div', { style: 'font-size:11px;color:var(--ink-2)', text: w.zh })
            ]),
            el('span', { class: 'pill', text: w.autoMapped ? '自动配图' : '指定' })
          ]));
        });
        previewHost.appendChild(el('div', { style: 'display:flex;justify-content:space-between;align-items:center;margin-top:12px' }, [
          el('span', { class: 'pill pill--green', text: '解析成功 ' + parsed.length + ' 词' }),
          res.skipped.length ? el('span', { class: 'pill pill--coral', text: '跳过无效行 ' + res.skipped.length }) : null
        ]));
        previewHost.appendChild(el('div', { class: 'hint', style: 'margin-top:6px', text: '点预览图可逐个更换词义图像；重复单词已自动去重。' }));
        previewHost.appendChild(rows);
        previewHost.appendChild(el('button', {
          type: 'button', class: 'btn btn--primary btn--block',
          text: '确认导入（' + parsed.length + ' 词）',
          onclick: function () {
            try {
              const lib = LS.createLibrary(nameInput.value || '我的导入词库', parsed, '自定义导入 · ' + parsed.length + ' 词');
              app.state.libraries.unshift(lib);
              app.save();
              app.prefs.libId = lib.id;
              app.openSubView('lib-detail', { libId: lib.id });
              DOM.toast('成功导入「' + lib.name + '」');
            } catch (err) {
              DOM.toast(err.message || '导入失败', 'error');
            }
          }
        }));
      } catch (err) {
        parsed = [];
        previewHost.innerHTML = '';
        previewHost.appendChild(el('div', { class: 'card', style: 'background:var(--red-soft);color:#C93B45;margin-top:12px', text: err.message || '解析失败' }));
      }
    }

    rootNode.classList.add('view-root--full');
    rootNode.appendChild(W.header('', '',
      el('div', { style: 'display:flex;align-items:center;gap:10px' }, [
        W.backButton(function () { app.openSubView(null); }),
        el('h1', { class: 'topbar__title', style: 'font-size:18px', text: '导入词库' })
      ]), null
    ));

    rootNode.appendChild(el('div', { class: 'card' }, [
      el('div', { class: 'field' }, [
        el('label', { class: 'field__label', text: '词库名称' }),
        nameInput
      ]),
      el('div', { class: 'field' }, [
        el('label', { class: 'field__label', text: '方式一：选择文件（CSV / TXT / JSON）' }),
        el('button', { type: 'button', class: 'btn btn--soft btn--block', text: '📂 选择本地词库文件',
          onclick: function () { fileInput.click(); } })
      ]),
      el('div', { class: 'field' }, [
        el('label', { class: 'field__label', text: '方式二：直接粘贴词表' }),
        textArea,
        el('div', { class: 'code-box', text:
          'apple 苹果\nhappy,开心的,/ˈhæpi/,adj.\n[{"en":"brave","zh":"勇敢的"},{"en":"ocean","zh":"海洋"}]' }),
        el('div', { class: 'hint', style: 'margin-top:6px', text: '每行一词，支持空格 / Tab / 逗号 / 短横线分隔；JSON 支持 en/zh 或 word/meaning 字段。导入后自动为每词生成含义一致的图片。' })
      ]),
      el('button', { type: 'button', class: 'btn btn--primary btn--block', text: '解析并预览', onclick: showPreview })
    ]));
    rootNode.appendChild(previewHost);
  }

  PW.Views = PW.Views || {};
  PW.Views.Libraries = { render: render };
})(typeof globalThis !== 'undefined' ? globalThis : this);
