(function (root) {
  'use strict';
  const PW = root.PW = root.PW || {};
  const DOM = PW.DOM;
  const el = DOM.el;
  const Storage = PW.Storage;
  const BuiltinLists = PW.BuiltinLists;
  const StudyService = PW.StudyService;
  const Config = PW.Config;

  const TABS = [
    { id: 'home', icon: '⚡', label: '速记' },
    { id: 'libraries', icon: '📚', label: '词库' },
    { id: 'mistakes', icon: '📕', label: '修改词库' },
    { id: 'settings', icon: '⚙️', label: '设置' }
  ];

  const app = {
    state: null,
    prefs: { libId: null, mode: 1 },
    tab: 'home',
    subView: null,
    subParams: {},
    onSubViewCleanup: null,
    studyActive: false,
    studySession: null,
    studyCleanup: null
  };

  function save() {
    app.state.settings.lastLibId = app.prefs.libId;
    app.state.settings.lastMode = app.prefs.mode;
    Storage.save(app.state);
  }

  function refreshTabbar() {
    const nav = DOM.$('#tabbar');
    nav.innerHTML = '';
    TABS.forEach(function (t) {
      const badge = t.id === 'mistakes' && app.state.mistakes.length
        ? el('span', { class: 'tabbar__badge', text: app.state.mistakes.length > 99 ? '99+' : String(app.state.mistakes.length) })
        : null;
      nav.appendChild(el('button', {
        type: 'button',
        class: 'tabbar__item' + (app.tab === t.id && !app.studyActive ? ' is-active' : ''),
        onclick: function () { navigate(t.id); }
      }, [
        el('span', { class: 'tabbar__icon', text: t.icon }),
        el('span', { text: t.label }),
        badge
      ]));
    });
  }

  function renderCurrentView() {
    const viewRoot = DOM.$('#view-root');
    viewRoot.innerHTML = '';
    viewRoot.classList.toggle('view-root--full', app.subView === 'import' || app.subView === 'lib-detail');
    const map = {
      home: PW.Views.Home,
      libraries: PW.Views.Libraries,
      mistakes: PW.Views.Mistakes,
      settings: PW.Views.Settings
    };
    const view = map[app.tab];
    if (view) view.render(viewRoot, app);
    refreshTabbar();
  }

  app.save = save;
  app.rerender = renderCurrentView;
  app.refreshTabbar = refreshTabbar;

  app.navigate = function (tab, params) {
    if (typeof app.onSubViewCleanup === 'function') {
      app.onSubViewCleanup();
      app.onSubViewCleanup = null;
    }
    app.tab = tab;
    app.subView = null;
    app.subParams = params || {};
    renderCurrentView();
    window.scrollTo(0, 0);
  };

  app.openSubView = function (name, params) {
    if (typeof app.onSubViewCleanup === 'function') {
      app.onSubViewCleanup();
      app.onSubViewCleanup = null;
    }
    app.subView = name;
    app.subParams = params || {};
    renderCurrentView();
    window.scrollTo(0, 0);
  };

  app.startStudy = function (libId, mode) {
    let session;
    try {
      session = StudyService.buildSession(app.state, libId, mode, {
        countdown: app.state.settings.countdown,
        shuffle: app.state.settings.shuffle
      });
    } catch (err) {
      DOM.toast(err.message || '无法开始速记', 'error');
      return;
    }
    app.prefs.libId = libId;
    app.prefs.mode = Number(mode);
    save();

    app.studyActive = true;
    app.studySession = session;
    DOM.$('#tabbar').style.display = 'none';
    const host = el('div', { id: 'study-host' });
    document.body.appendChild(host);
    app.studyCleanup = PW.Views.Study.mount(host, app, session);
  };

  app.exitStudy = function () {
    const cleanup = app.studyCleanup;
    app.studyCleanup = null;
    if (cleanup) cleanup();
    const host = DOM.$('#study-host');
    if (host && host.parentNode) host.parentNode.removeChild(host);
    DOM.$('#tabbar').style.display = '';
    app.studyActive = false;
    app.studySession = null;
    renderCurrentView();
    refreshTabbar();
  };

  function init() {
    app.state = Storage.ensureInitialized(BuiltinLists.getBuiltinLibraries());
    app.prefs = {
      libId: app.state.settings.lastLibId || (app.state.libraries[0] && app.state.libraries[0].id),
      mode: app.state.settings.lastMode || 1
    };
    if (app.state.settings.lastLibId !== app.prefs.libId || !app.state.settings.lastMode) save();
    renderCurrentView();

    if ('serviceWorker' in navigator && location.protocol !== 'file:') {
      navigator.serviceWorker.register('./sw.js').catch(function () { /* 离线缓存非必需 */ });
    }
  }

  PW.App = app;
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
