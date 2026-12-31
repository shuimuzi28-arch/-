(function (root) {
  'use strict';
  const PW = root.PW = root.PW || {};
  const DOM = PW.DOM;
  const el = DOM.el;
  const ImageService = PW.ImageService;
  const SemanticMap = PW.SemanticMap;

  function libCover(lib, style) {
    const box = el('div', { class: 'lib-card__thumb' });
    const words = (lib.words || []).slice(0, 4);
    for (let i = 0; i < 4; i += 1) {
      if (words[i]) {
        const img = el('img', { src: ImageService.getImage(words[i], { style: style }), alt: words[i].en });
        box.appendChild(img);
      } else {
        box.appendChild(el('span', { text: ['📖', '✨', '💡', '🎯'][i] }));
      }
    }
    return box;
  }

  function libChips(app, selectedId, onSelect) {
    const wrap = el('div', { class: 'choice-scroll' });
    const libs = [{ id: PW.Config.mistakeLibraryId, name: '修改词库', desc: '错词重学', words: app.state.mistakes, category: 'mistakes' }]
      .concat(app.state.libraries);
    libs.forEach(function (lib) {
      const count = (lib.words || []).length;
      const chip = el('button', {
        type: 'button',
        class: 'lib-chip' + (lib.id === selectedId ? ' is-selected' : ''),
        onclick: function () { onSelect(lib.id); }
      }, [
        el('span', { class: 'lib-chip__check', text: '✓' }),
        el('div', { class: 'lib-chip__cover' },
          (lib.words || []).slice(0, 4).map(function (w) { return el('span', { text: w.emoji || '✨' }); })
            .concat(Array.from({ length: Math.max(0, 4 - Math.min(4, (lib.words || []).length)) }, function () {
              return el('span', { text: '·' });
            }))
        ),
        el('div', { class: 'lib-chip__name', text: lib.name }),
        el('div', { class: 'lib-chip__meta', text: count + ' 词' + (lib.category === 'mistakes' ? ' · 去重' : '') })
      ]);
      wrap.appendChild(chip);
    });
    return wrap;
  }

  function openEmojiPicker(current, onPick) {
    const content = el('div', { class: 'sheet-body' }, [
      el('h3', { class: 'sheet-title', text: '选择词义图像' }),
      el('p', { class: 'sheet-desc', text: '挑选一个最能代表这个单词含义的图标，系统会重新生成配图' })
    ]);
    SemanticMap.EMOJI_PALETTE.forEach(function (group) {
      const grid = el('div', { class: 'emoji-grid' });
      group.items.forEach(function (emoji) {
        grid.appendChild(el('button', {
          type: 'button',
          class: emoji === current ? 'is-active' : '',
          text: emoji,
          onclick: function () {
            DOM.closeSheet();
            onPick(emoji);
          }
        }));
      });
      content.appendChild(el('div', { class: 'emoji-group' }, [
        el('div', { class: 'emoji-group__title', text: group.group }),
        grid
      ]));
    });
    return DOM.openSheet(content);
  }

  function wordRow(word, opts) {
    const o = opts || {};
    const img = el('img', {
      class: 'word-row__img',
      src: ImageService.getImage(word, { style: o.style }),
      alt: word.en
    });
    img.addEventListener('click', function () {
      if (o.onEditEmoji) o.onEditEmoji(word, img);
    });
    img.style.cursor = 'pointer';

    const actions = el('div', { class: 'word-row__actions' });
    if (o.onEditEmoji) {
      actions.appendChild(el('button', {
        type: 'button', class: 'mini-btn', title: '更换词义图像', text: '😀',
        onclick: function () { o.onEditEmoji(word, img); }
      }));
    }
    if (o.onUploadImage) {
      actions.appendChild(el('button', {
        type: 'button', class: 'mini-btn', title: '上传自定义图片', text: '🖼️',
        onclick: function () { o.onUploadImage(word, img); }
      }));
    }
    if (o.onDelete) {
      actions.appendChild(el('button', {
        type: 'button', class: 'mini-btn', title: '删除词条', text: '🗑️',
        onclick: function () { o.onDelete(word); }
      }));
    }

    return el('div', { class: 'word-row' }, [
      img,
      el('div', { class: 'word-row__main' }, [
        el('div', {}, [
          el('span', { class: 'word-row__en', text: word.en }),
          word.phonetic ? el('span', { class: 'word-row__phonetic', text: word.phonetic }) : null
        ]),
        el('div', { class: 'word-row__zh', text: word.zh || '' })
      ]),
      o.badge ? el('span', { class: 'pill pill--coral', text: o.badge(word) }) : null,
      actions
    ]);
  }

  function emptyState(icon, title, desc, action) {
    return el('div', { class: 'empty' }, [
      el('div', { class: 'empty__icon', text: icon }),
      el('div', { class: 'empty__title', text: title }),
      el('div', { class: 'empty__desc', text: desc }),
      action || null
    ]);
  }

  function header(title, sub, leftNode, rightNode) {
    return el('div', { class: 'topbar' }, [
      leftNode || el('div', {}, [
        el('h1', { class: 'topbar__title', text: title }),
        sub ? el('p', { class: 'topbar__sub', text: sub }) : null
      ]),
      rightNode || null
    ]);
  }

  function backButton(onClick) {
    return el('button', { type: 'button', class: 'icon-btn', text: '←', onclick: onClick });
  }

  function confirmDeleteWord(app, libId, word) {
    DOM.confirmDialog('删除词条', '确定要从「' + word.en + '」所在词库删除该词条吗？', '删除', true)
      .then(function (ok) {
        if (!ok) return;
        PW.LibraryService.deleteWord(app.state, libId, word.id);
        app.save();
        app.rerender();
        DOM.toast('已删除 ' + word.en);
      });
  }

  function editEmoji(app, libId, word, imgNode) {
    openEmojiPicker(word.emoji, function (emoji) {
      PW.LibraryService.updateWord(app.state, libId, word.id, { emoji: emoji, customImage: '' });
      app.save();
      const url = ImageService.getImage(word, { style: app.state.settings.imageStyle });
      if (imgNode) imgNode.src = url;
      else app.rerender();
      DOM.toast('已更新「' + word.en + '」的配图');
    });
  }

  function uploadImage(app, libId, word, imgNode) {
    const input = el('input', { type: 'file', accept: 'image/*', style: 'display:none' });
    document.body.appendChild(input);
    input.addEventListener('change', function () {
      const file = input.files && input.files[0];
      if (!file) return;
      ImageService.compressFile(file, 360).then(function (dataUrl) {
        PW.LibraryService.updateWord(app.state, libId, word.id, { customImage: dataUrl });
        app.save();
        if (imgNode) imgNode.src = dataUrl;
        else app.rerender();
        DOM.toast('已设置「' + word.en + '」的自定义图片');
      }).catch(function (err) {
        DOM.toast(err.message || '图片上传失败', 'error');
      }).finally(function () {
        document.body.removeChild(input);
      });
    });
    input.click();
  }

  PW.Widgets = {
    libCover, libChips, openEmojiPicker, wordRow, emptyState, header, backButton,
    confirmDeleteWord, editEmoji, uploadImage
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
