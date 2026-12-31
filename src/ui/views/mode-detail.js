(function (root) {
  'use strict';
  const PW = root.PW = root.PW || {};
  const DOM = PW.DOM;
  const el = DOM.el;
  const W = PW.Widgets;
  const Config = PW.Config;

  function formatTime(ts) {
    if (!ts) return '';
    const d = new Date(ts);
    const pad = function (n) { return n < 10 ? '0' + n : String(n); };
    return (d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }

  function recordsForMode(app, modeId) {
    return PW.StudyService.getResumableRecords(app.state).filter(function (r) {
      return Number(r.mode) === Number(modeId);
    });
  }

  function selectedLib(app) {
    const libs = app.state.libraries.filter(function (l) { return l.id !== Config.mistakeLibraryId; });
    const found = libs.find(function (l) { return l.id === app.prefs.libId; });
    const lib = found || libs[0] || null;
    if (lib) app.prefs.libId = lib.id;
    return lib;
  }

  function render(rootNode, app) {
    const params = app.subParams || {};
    const modeId = Number(params.mode) || app.prefs.mode || 1;
    const mode = Config.modes.find(function (m) { return m.id === modeId; }) || Config.modes[0];
    app.prefs.mode = mode.id;
    const records = recordsForMode(app, mode.id);
    const lib = selectedLib(app);

    rootNode.appendChild(W.header(mode.name, mode.label + ' · ' + app.state.settings.countdown + ' 秒一格',
      W.backButton(function () { app.navigate('home'); })));

    // 词库选择
    if (lib) {
      const libTabs = el('div', { class: 'lib-tabs' });
      app.state.libraries.forEach(function (item) {
        if (item.id === Config.mistakeLibraryId) return;
        libTabs.appendChild(el('button', {
          type: 'button',
          class: 'lib-tab' + (item.id === lib.id ? ' is-active' : ''),
          text: item.name + '（' + (item.words || []).length + '）',
          onclick: function () {
            app.prefs.libId = item.id;
            app.save();
            app.rerender();
          }
        }));
      });
      rootNode.appendChild(el('section', { class: 'section' }, [
        el('div', { class: 'section__head' }, [
          el('h2', { class: 'section__title', text: '选择词库' })
        ]),
        libTabs
      ]));
    }

    // 本模式的学习记录
    const list = el('div', { class: 'record-list' });
    records.forEach(function (rec) {
      const total = rec.keys.length;
      const done = Math.min(Number(rec.index) || 0, total);
      const completed = done >= total;
      const st = rec.stats || {};
      const pct = Math.round(done / total * 100);
      const title = (rec.libraryName || '词库') + (rec.groupIndex != null ? ' · 分组' : '') +
        (completed ? ' · 已完成' : '');
      const sub = (completed ? '整轮完成 ' + total + ' 词' : '已学 ' + done + ' / ' + total + ' 词') +
        ' · ✓ ' + (st.correct || 0) + ' · ✗ ' + (st.wrong || 0) +
        (formatTime(rec.updatedAt) ? ' · ' + formatTime(rec.updatedAt) : '');
      list.appendChild(el('div', { class: 'record-row' }, [
        el('div', { class: 'record-row__body' }, [
          el('div', { class: 'record-row__title', text: title }),
          el('div', { class: 'record-row__sub', text: sub }),
          el('div', { class: 'record-row__bar' }, [el('i', { style: 'width:' + pct + '%' })])
        ]),
        completed
          ? el('button', {
            type: 'button', class: 'btn btn--primary record-row__go', text: '再来一轮',
            onclick: function () {
              app.startStudy(rec.libraryId, rec.mode, {
                restart: true, groupIndex: rec.groupIndex == null ? undefined : rec.groupIndex
              });
            }
          })
          : el('button', {
            type: 'button', class: 'btn btn--primary record-row__go', text: '继续',
            onclick: function () { app.startStudy(rec.libraryId, rec.mode, { resumeKey: rec.key }); }
          }),
        completed ? null : el('button', {
          type: 'button', class: 'btn btn--ghost btn--sm record-row__restart', text: '重来',
          onclick: function () {
            app.startStudy(rec.libraryId, rec.mode, {
              restart: true, groupIndex: rec.groupIndex == null ? undefined : rec.groupIndex
            });
          }
        }),
        el('button', {
          type: 'button', class: 'record-row__del', text: '×', title: '删除这条记录',
          onclick: function () {
            delete app.state.studyRecords[rec.key];
            if (PW.ArticleService && PW.ArticleService.syncFromStudyRecords) {
              PW.ArticleService.syncFromStudyRecords(app.state);
            }
            app.save();
            app.rerender();
            DOM.toast('已删除该条学习记录');
          }
        })
      ]));
    });

    rootNode.appendChild(el('section', { class: 'section' }, [
      el('div', { class: 'section__head' }, [
        el('h2', { class: 'section__title', text: mode.name + ' · 学习记录' }),
        el('span', { class: 'section__more', text: records.length + ' 条' })
      ]),
      records.length ? list : W.emptyState('📌', '该模式还没有学习记录',
        '选择词库后开始速记，进度会自动保存在这个模式下。'),
      el('div', { class: 'hint', text: '进度保存在本机对应模式下；整轮完成后记录会保留，可随时重来或手动删除。' })
    ]));

    // 模式页主按钮
    if (lib && (lib.words || []).length) {
      const key = PW.StudyService.recordKey(lib.id, mode.id, null);
      const rec = (app.state.studyRecords || {})[key];
      const hasProgress = rec && Number(rec.index) > 0 && Number(rec.index) < (rec.keys || []).length;
      const children = [
        el('button', {
          type: 'button',
          class: 'btn btn--primary btn--block',
          text: hasProgress
            ? '继续速记 · ' + lib.name + '（第 ' + (Number(rec.index) + 1) + ' / ' + rec.keys.length + ' 词）'
            : '开始速记 · ' + lib.name + '（' + lib.words.length + ' 词）',
          onclick: function () {
            app.startStudy(lib.id, mode.id, hasProgress ? { resumeKey: key } : { restart: true });
          }
        })
      ];
      if (hasProgress) {
        children.push(el('button', {
          type: 'button', class: 'text-btn sticky-cta__restart', text: '从头开始这一轮',
          onclick: function () { app.startStudy(lib.id, mode.id, { restart: true }); }
        }));
      }
      rootNode.appendChild(el('div', { class: 'sticky-cta' }, children));
    }
  }

  PW.Views = PW.Views || {};
  PW.Views.ModeDetail = { render: render };
})(typeof globalThis !== 'undefined' ? globalThis : this);
