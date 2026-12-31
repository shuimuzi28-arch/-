(function (root) {
  'use strict';
  const PW = root.PW = root.PW || {};
  const DOM = PW.DOM;
  const el = DOM.el;
  const W = PW.Widgets;
  const Config = PW.Config;
  const Storage = PW.Storage;
  const BuiltinLists = PW.BuiltinLists;
  const ImageService = PW.ImageService;

  function render(rootNode, app) {
    const s = app.state.settings;
    rootNode.appendChild(W.header('设置', '所有数据仅保存在本机，无需登录'));

    const countdownSeg = el('div', { class: 'segmented' });
    Config.countdownOptions.forEach(function (n) {
      countdownSeg.appendChild(el('button', {
        type: 'button', class: s.countdown === n ? 'is-active' : '', text: n + ' 秒',
        onclick: function () {
          s.countdown = n;
          app.save();
          app.rerender();
          DOM.toast('倒计时已设为 ' + n + ' 秒');
        }
      }));
    });

    const styleSeg = el('div', { class: 'segmented' });
    [['vivid', '活泼插画'], ['minimal', '简约卡片']].forEach(function (pair) {
      styleSeg.appendChild(el('button', {
        type: 'button', class: s.imageStyle === pair[0] ? 'is-active' : '', text: pair[1],
        onclick: function () {
          s.imageStyle = pair[0];
          ImageService.clearCache();
          app.save();
          app.rerender();
          DOM.toast('已切换为' + pair[1]);
        }
      }));
    });

    rootNode.appendChild(el('div', { class: 'settings-list' }, [
      el('div', { class: 'settings-group' }, [
        el('div', { class: 'settings-group__title', text: '速记偏好' }),
        el('div', { class: 'field', style: 'margin:10px 0 14px' }, [
          el('label', { class: 'field__label', text: '每词倒计时' }),
          countdownSeg
        ]),
        el('div', { class: 'switch-row' }, [
          el('div', {}, [
            el('div', { class: 'switch-row__title', text: '随机打乱词序' }),
            el('div', { class: 'switch-row__desc', text: '每次开始速记时随机排列' })
          ]),
          el('button', {
            type: 'button', class: 'switch' + (s.shuffle ? ' is-on' : ''),
            onclick: function () { s.shuffle = !s.shuffle; app.save(); app.rerender(); }
          })
        ]),
        el('div', { class: 'switch-row' }, [
          el('div', {}, [
            el('div', { class: 'switch-row__title', text: '答对后自动移出错词' }),
            el('div', { class: 'switch-row__desc', text: '重学修改词库时答对即视为掌握' })
          ]),
          el('button', {
            type: 'button', class: 'switch' + (s.removeOnCorrect ? ' is-on' : ''),
            onclick: function () { s.removeOnCorrect = !s.removeOnCorrect; app.save(); app.rerender(); }
          })
        ])
      ]),
      el('div', { class: 'settings-group' }, [
        el('div', { class: 'settings-group__title', text: '词义图片' }),
        el('div', { class: 'field', style: 'margin:10px 0 8px' }, [
          el('label', { class: 'field__label', text: '配图风格' }),
          styleSeg
        ]),
        el('div', { class: 'hint', text: '每个单词会根据词义自动生成无文字插画；在词库详情中可点击图片更换图标，或上传自定义图片。' })
      ]),
      el('div', { class: 'settings-group' }, [
        el('div', { class: 'settings-group__title', text: '数据管理' }),
        el('div', { style: 'display:grid;gap:8px;margin-top:10px' }, [
          el('button', {
            type: 'button', class: 'btn btn--ghost btn--block', text: '📤 导出学习数据备份（JSON）',
            onclick: function () {
              DOM.download('闪记词-备份-' + new Date().toISOString().slice(0, 10) + '.json',
                JSON.stringify(app.state, null, 2));
              DOM.toast('备份已导出');
            }
          }),
          el('button', {
            type: 'button', class: 'btn btn--ghost btn--block', text: '🔄 恢复内置词库',
            onclick: function () {
              DOM.confirmDialog('恢复内置词库', '将补齐或重置 5 套内置词库，自定义词库与修改词库不受影响。', '恢复', false)
                .then(function (ok) {
                  if (!ok) return;
                  const custom = app.state.libraries.filter(function (l) { return !l.builtin; });
                  app.state.libraries = BuiltinLists.getBuiltinLibraries().concat(custom);
                  app.save();
                  DOM.toast('内置词库已恢复');
                });
            }
          }),
          el('button', {
            type: 'button', class: 'btn btn--ghost btn--block', style: 'color:var(--red)', text: '⚠️ 清空全部数据',
            onclick: function () {
              DOM.confirmDialog('清空全部数据', '将删除所有自定义词库、修改词库和学习记录，且无法恢复。建议先导出备份。', '确认清空', true)
                .then(function (ok) {
                  if (!ok) return;
                  Storage.clear();
                  app.state = Storage.ensureInitialized(BuiltinLists.getBuiltinLibraries());
                  app.prefs = { libId: app.state.libraries[0].id, mode: 1 };
                  app.save();
                  app.rerender();
                  DOM.toast('已重置为初始状态');
                });
            }
          })
        ])
      ]),
      el('div', { class: 'settings-group' }, [
        el('div', { class: 'settings-group__title', text: '关于' }),
        el('div', { class: 'hint', text: '闪记词 v' + Config.version + ' · 纯本地离线运行，无需账号与网络。可添加到手机主屏幕像 App 一样使用。' })
      ])
    ]));
  }

  PW.Views = PW.Views || {};
  PW.Views.Settings = { render: render };
})(typeof globalThis !== 'undefined' ? globalThis : this);
