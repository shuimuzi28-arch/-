(function (root) {
  'use strict';
  const PW = root.PW = root.PW || {};
  const DOM = PW.DOM;
  const el = DOM.el;
  const ImageService = PW.ImageService;
  const SemanticMap = PW.SemanticMap;

  const pct = (v) => Math.round(v * 10000) / 100;

  function propImage(word, sizePct, xPct, yPct) {
    const fmt = (v) => Math.round(v * 100) / 100;
    return el('img', {
      class: 'word-picture__prop',
      src: ImageService.emojiSrc(word.emoji),
      alt: '',
      'aria-hidden': 'true',
      style: 'left:' + fmt(xPct) + '%;top:' + fmt(yPct) + '%;width:' + fmt(sizePct) + '%',
      onerror: function () {
        this.onerror = null;
        this.src = 'assets/emoji/2728.png';
      }
    });
  }

  function wordThumb(word, opts) {
    const o = opts || {};
    const box = el('div', { class: 'word-thumb' + (o.className ? ' ' + o.className : '') });
    box.appendChild(el('img', {
      class: 'word-thumb__base',
      src: word.customImage || ImageService.getImage(word, { style: o.style }),
      alt: word.en
    }));
    if (!word.customImage) box.appendChild(propImage(word, o.propSize || 44, 50, 50));
    return box;
  }

  function updateThumb(node, word, style) {
    if (!node) return;
    const base = node.children && node.children[0];
    const prop = node.children && node.children[1];
    if (base) base.src = word.customImage || ImageService.getImage(word, { style: style });
    if (prop) {
      if (word.customImage) prop.style.display = 'none';
      else {
        prop.style.display = '';
        prop.src = ImageService.emojiSrc(word.emoji);
      }
    }
  }

  function libCover(lib, style) {
    const box = el('div', { class: 'lib-card__thumb' });
    const words = (lib.words || []).slice(0, 4);
    for (let i = 0; i < 4; i += 1) {
      if (words[i]) {
        box.appendChild(wordThumb(words[i], { style: style, className: 'lib-card__tile' }));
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
    const img = wordThumb(word, { style: o.style, className: 'word-row__img' });
    img.addEventListener('click', function () {
      if (o.onEditEmoji) o.onEditEmoji(word, img);
    });
    img.style.cursor = 'pointer';

    const actions = el('div', { class: 'word-row__actions' });
    if (o.onEdit) {
      actions.appendChild(el('button', {
        type: 'button', class: 'mini-btn', title: '编辑词条', text: '✏️',
        onclick: function () { o.onEdit(word); }
      }));
    }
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

  function editWord(app, libId, word) {
    const LS = PW.LibraryService;
    const enInput = el('input', { class: 'input', id: 'edit-word-en', value: word.en, maxlength: 60 });
    const zhInput = el('input', { class: 'input', id: 'edit-word-zh', value: word.zh || '', maxlength: 120 });
    const phInput = el('input', { class: 'input', id: 'edit-word-ph', value: word.phonetic || '', maxlength: 60, placeholder: '选填，如 /ˈhæpi/' });

    function save() {
      const en = enInput.value.trim();
      const zh = zhInput.value.trim();
      const phonetic = phInput.value.trim();
      if (!LS.VALID_EN.test(en)) {
        return DOM.toast('英文只支持字母、空格、连字符和撇号', 'error');
      }
      if (!zh) return DOM.toast('请填写中文释义', 'error');
      const patch = { en: en, zh: zh, phonetic: phonetic };
      if (!word.customImage && (en !== word.en || zh !== word.zh)) {
        const mapped = SemanticMap.mapWord(en, zh);
        patch.emoji = mapped.emoji;
        patch.scene = mapped.scene;
      }
      if (libId === PW.Config.mistakeLibraryId) {
        const res = PW.MistakeService.editMistake(app.state, word.id, patch);
        if (!res.ok) return DOM.toast(res.error, 'error');
      } else {
        const lib = LS.getLibrary(app.state, libId);
        const dup = lib.words.find(function (w) {
          return w.id !== word.id && PW.Id.normalizeWord(w.en) === PW.Id.normalizeWord(en);
        });
        if (dup) return DOM.toast('该词库中已存在「' + en + '」', 'error');
        LS.updateWord(app.state, libId, word.id, patch);
      }
      app.save();
      DOM.closeSheet();
      app.rerender();
      DOM.toast('已更新「' + en + '」');
    }

    const content = el('div', { class: 'sheet-body' }, [
      el('h3', { class: 'sheet-title', text: '编辑词条' }),
      el('p', { class: 'sheet-desc', text: '修改英文或中文释义后，会自动重新匹配词义图像' }),
      el('div', { class: 'field' }, [
        el('label', { class: 'field__label', text: '英文单词' }),
        enInput
      ]),
      el('div', { class: 'field' }, [
        el('label', { class: 'field__label', text: '中文释义' }),
        zhInput
      ]),
      el('div', { class: 'field' }, [
        el('label', { class: 'field__label', text: '音标（选填）' }),
        phInput
      ]),
      el('div', { class: 'sheet-actions' }, [
        el('button', { type: 'button', class: 'btn btn--ghost', text: '取消', onclick: DOM.closeSheet }),
        el('button', { type: 'button', class: 'btn btn--primary', text: '保存', onclick: save })
      ])
    ]);
    DOM.openSheet(content);
  }

  function editEmoji(app, libId, word, imgNode) {
    openEmojiPicker(word.emoji, function (emoji) {
      PW.LibraryService.updateWord(app.state, libId, word.id, { emoji: emoji, customImage: '' });
      app.save();
      if (imgNode) updateThumb(imgNode, word, app.state.settings.imageStyle);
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

  // 词义图 + 人物姿势层：Canvas 仅绘制底色与词义物件，人物由 DOM 叠加，兼容 file://
  function wordPicture(word, opts) {
    const o = opts || {};
    const style = o.style || (PW.Config && PW.Config.defaultSettings.imageStyle) || 'minimal';
    const pose = ImageService.getPose(word, o);
    if (!pose.enabled) {
      return wordThumb(word, {
        style: style,
        className: 'word-pic__single' + (o.compact ? ' word-pic__single--compact' : '')
      });
    }
    const L = pose.layout;
    const box = el('div', { class: 'word-picture' + (o.compact ? ' word-picture--compact' : '') });
    box.appendChild(el('img', {
      class: 'word-picture__base',
      src: word.customImage || ImageService.getImage(word, { style: style, compose: true }),
      alt: word.en
    }));
    if (L.propSize > 0 && !word.customImage) {
      const tint = ImageService.glowTint(word.scene || 'abstract');
      box.appendChild(el('div', {
        class: 'word-picture__shadow',
        'aria-hidden': 'true',
        style: 'left:' + pct(L.propX) + '%;top:' + pct(L.propY + L.propSize * 0.52 + 0.04)
          + '%;width:' + pct(L.propSize) + '%;background:' + tint[0]
      }));
    }
    box.appendChild(el('img', {
      class: 'word-picture__pose',
      src: pose.src,
      alt: '',
      style: 'left:' + pct(L.px) + '%;top:' + pct(L.py) + '%;width:' + pct(L.pw) + '%'
    }));
    if (L.propSize > 0 && !word.customImage) {
      const prop = propImage(word, L.propSize * 100, L.propX * 100, L.propY * 100);
      prop.style.filter = 'drop-shadow(0 5px 7px rgba(120,70,70,.16))';
      box.appendChild(prop);
    }
    return box;
  }

  PW.Widgets = {
    libCover, libChips, openEmojiPicker, wordRow, wordPicture, wordThumb, updateThumb, emptyState, header, backButton,
    confirmDeleteWord, editWord, editEmoji, uploadImage
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
