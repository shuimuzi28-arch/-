(function (root) {
  'use strict';
  const PW = root.PW = root.PW || {};
  const DOM = PW.DOM;
  const el = DOM.el;
  const W = PW.Widgets;
  const Config = PW.Config;

  function render(rootNode, app) {
    const state = app.state;
    const prefs = app.prefs;
    const selectedLib = prefs.libId === Config.mistakeLibraryId
      ? { id: Config.mistakeLibraryId, name: '修改词库', words: state.mistakes }
      : state.libraries.find(function (l) { return l.id === prefs.libId; }) || state.libraries[0];
    if (selectedLib) prefs.libId = selectedLib.id;
    const libCount = selectedLib ? (selectedLib.words || []).length : 0;
    const mode = Config.modes.find(function (m) { return m.id === prefs.mode; }) || Config.modes[0];
    prefs.mode = mode.id;

    const guideBtn = el('button', { class: 'icon-btn', title: '玩法说明', text: '?', onclick: showGuide });

    const hero = el('div', { class: 'hero' }, [
      el('div', { class: 'hero__tag', text: 'FLASH WORD · 无需登录' }),
      el('div', { class: 'hero__title', text: '一图一词，3 秒闪记' }),
      el('p', { class: 'hero__desc', text: '图片与词义一致 · 左滑切换 · 错词自动收进修改词库' }),
      el('div', { class: 'hero__stats' }, [
        el('div', {}, [
          el('div', { class: 'hero__stat-num', text: String(state.stats.studied || 0) }),
          el('div', { class: 'hero__stat-label', text: '累计速记词次' })
        ]),
        el('div', {}, [
          el('div', { class: 'hero__stat-num', text: String(state.mistakes.length) }),
          el('div', { class: 'hero__stat-label', text: '修改词库待巩固' })
        ]),
        el('div', {}, [
          el('div', { class: 'hero__stat-num', text: String(state.libraries.length) }),
          el('div', { class: 'hero__stat-label', text: '可用词库' })
        ])
      ]),
      el('div', { class: 'hero__deco', text: '⚡' })
    ]);

    const libSection = el('section', { class: 'section' }, [
      el('div', { class: 'section__head' }, [
        el('h2', { class: 'section__title', text: '① 选择词库' }),
        el('button', { class: 'text-btn', text: '导入词库 →', onclick: function () { app.openSubView('import'); } })
      ]),
      W.libChips(app, prefs.libId, function (id) {
        prefs.libId = id;
        app.rerender();
      })
    ]);

    const modeList = el('div', { class: 'mode-list' });
    Config.modes.forEach(function (m) {
      modeList.appendChild(el('button', {
        type: 'button',
        class: 'mode-item' + (m.id === prefs.mode ? ' is-selected' : ''),
        onclick: function () {
          prefs.mode = m.id;
          app.rerender();
        }
      }, [
        el('div', { class: 'mode-item__num', text: String(m.id) }),
        el('div', {}, [
          el('div', { class: 'mode-item__name', text: m.name }),
          el('div', { class: 'mode-item__desc', text: m.label })
        ]),
        el('span', { class: 'pill mode-item__tag', text: m.quiz ? '答题' : '速览' }),
        el('span', { class: 'mode-item__check', text: '✓' })
      ]));
    });

    const modeSection = el('section', { class: 'section' }, [
      el('div', { class: 'section__head' }, [
        el('h2', { class: 'section__title', text: '② 选择速记模式' }),
        el('span', { class: 'section__more', text: '右上角 ' + state.settings.countdown + ' 秒倒计时' })
      ]),
      modeList
    ]);

    const cta = el('div', { class: 'sticky-cta' }, [
      el('button', {
        type: 'button',
        class: 'btn btn--primary btn--block' + (libCount ? '' : ' btn--disabled'),
        text: libCount ? '开始速记 · ' + selectedLib.name + '（' + libCount + ' 词）' : '请先选择有单词的词库',
        onclick: function () {
          if (!libCount) return;
          app.startStudy(prefs.libId, prefs.mode);
        }
      })
    ]);

    rootNode.appendChild(W.header('速记', '选词库 · 选模式 · 3 秒一格', null, guideBtn));
    rootNode.appendChild(hero);
    rootNode.appendChild(libSection);
    rootNode.appendChild(modeSection);
    rootNode.appendChild(cta);
  }

  function showGuide() {
    const content = el('div', { class: 'sheet-body' }, [
      el('h3', { class: 'sheet-title', text: '怎么玩？' }),
      el('p', { class: 'sheet-desc', text: '每个单词都会自动生成一张与其含义一致的插画图片，无需登录，数据保存在本机。' }),
      el('div', { class: 'hint', html:
        '<b>⏱ 3 秒自动切换</b>：右上角倒计时归零自动进入下一词；3 秒内可<b>向左滑动</b>手动切换。<br><br>' +
        '<b>🎯 5 种模式</b>：全显 / 英+图 / 仅英文 / 看英选图 / 看图选英。<br><br>' +
        '<b>📕 修改词库</b>：答题模式选错或超时会自动收录，去重保存；可在「修改词库」里重新速记，也可在词库详情中手动更换每个词的配图或上传自己的图片。'
      }),
      el('div', { style: 'margin-top:18px' }, el('button', {
        type: 'button', class: 'btn btn--primary btn--block', text: '知道了',
        onclick: function () { DOM.closeSheet(); }
      }))
    ]);
    DOM.openSheet(content);
  }

  PW.Views = PW.Views || {};
  PW.Views.Home = { render: render };
})(typeof globalThis !== 'undefined' ? globalThis : this);
