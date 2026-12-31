(function (root) {
  'use strict';
  const PW = root.PW = root.PW || {};
  const DOM = PW.DOM;
  const el = DOM.el;
  const W = PW.Widgets;
  const MS = PW.MistakeService;
  const Config = PW.Config;

  function render(rootNode, app) {
    const state = app.state;
    const list = state.mistakes;
    const style = state.settings.imageStyle;

    rootNode.appendChild(W.header('修改词库', '答错或超时的单词自动收录 · 已自动去重'));

    if (!list.length) {
      rootNode.appendChild(el('div', { class: 'card' }, [
        W.emptyState('🎯', '还没有需要巩固的单词',
          '在速记的「看英选图」或「看图选英」模式中答错、超时，单词就会自动收进这里，去重保存，随时重新速记。',
          el('button', { type: 'button', class: 'btn btn--primary', text: '去开始速记',
            onclick: function () { app.navigate('home'); } }))
      ]));
      return;
    }

    const modeRow = el('div', { style: 'display:flex;gap:6px;flex-wrap:wrap;margin-top:10px' });
    Config.modes.forEach(function (m) {
      modeRow.appendChild(el('button', {
        type: 'button',
        class: 'pill' + (app.prefs.mode === m.id ? ' pill--primary' : ''),
        text: m.id + '. ' + m.tag,
        onclick: function () { app.prefs.mode = m.id; app.rerender(); }
      }));
    });

    rootNode.appendChild(el('div', { class: 'card' }, [
      el('div', { style: 'display:flex;justify-content:space-between;align-items:center' }, [
        el('div', {}, [
          el('div', { style: 'font-size:18px;font-weight:800', text: list.length + ' 个待巩固词' }),
          el('div', { class: 'hint', text: '重学模式：' + (Config.modes.find(function (m) { return m.id === app.prefs.mode; }) || {}).name })
        ]),
        el('button', {
          type: 'button', class: 'btn btn--primary',
          text: '▶ 开始重学',
          onclick: function () { app.startStudy(Config.mistakeLibraryId, app.prefs.mode); }
        })
      ]),
      modeRow,
      el('div', { class: 'switch-row', style: 'margin-top:12px' }, [
        el('div', {}, [
          el('div', { class: 'switch-row__title', text: '答对后自动移出' }),
          el('div', { class: 'switch-row__desc', text: '在答题模式重学答对时，自动从修改词库移除' })
        ]),
        el('button', {
          type: 'button',
          class: 'switch' + (state.settings.removeOnCorrect ? ' is-on' : ''),
          'aria-label': '答对后自动移出',
          onclick: function () {
            state.settings.removeOnCorrect = !state.settings.removeOnCorrect;
            app.save();
            app.rerender();
          }
        })
      ])
    ]));

    rootNode.appendChild(el('section', { class: 'section' }, [
      el('div', { class: 'section__head' }, [
        el('h2', { class: 'section__title', text: '错词列表' }),
        el('button', {
          type: 'button', class: 'text-btn', style: 'color:var(--red)', text: '清空',
          onclick: function () {
            DOM.confirmDialog('清空修改词库', '确定清空全部 ' + list.length + ' 个错词吗？此操作不可恢复。', '清空', true)
              .then(function (ok) {
                if (!ok) return;
                MS.clearMistakes(app.state);
                app.save();
                app.rerender();
                DOM.toast('已清空修改词库');
              });
          }
        })
      ]),
      el('div', { class: 'word-list' }, list.slice(0, 120).map(function (w) {
        return W.wordRow(w, {
          style: style,
          badge: function (item) { return '错 ' + (item.wrongCount || 1) + ' 次'; },
          onEdit: function (word) { W.editWord(app, Config.mistakeLibraryId, word); },
          onEditEmoji: function (word, img) { W.editEmoji(app, Config.mistakeLibraryId, word, img); },
          onUploadImage: function (word, img) { W.uploadImage(app, Config.mistakeLibraryId, word, img); },
          onDelete: function (word) {
            DOM.confirmDialog('移除错词', '确定从修改词库移除「' + word.en + '」吗？', '移除', true)
              .then(function (ok) {
                if (!ok) return;
                MS.removeMistake(app.state, word.id);
                app.save();
                app.rerender();
                DOM.toast('已移除 ' + word.en);
              });
          }
        });
      }))
    ]));

    if (list.length > 120) {
      rootNode.appendChild(el('div', { class: 'hint', style: 'text-align:center;margin-top:12px',
        text: '仅显示前 120 个，开始重学将覆盖全部 ' + list.length + ' 词' }));
    }
  }

  PW.Views = PW.Views || {};
  PW.Views.Mistakes = { render: render };
})(typeof globalThis !== 'undefined' ? globalThis : this);
