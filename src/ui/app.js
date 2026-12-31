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
    if (PW.ImageService && PW.ImageService.setCharacterStyle) {
      PW.ImageService.setCharacterStyle(app.state.settings.characterStyle || 'soft');
    }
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
        onclick: function () { app.navigate(t.id); }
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
    viewRoot.classList.remove('view-root--full');
    const map = {
      home: PW.Views.Home,
      libraries: PW.Views.Libraries,
      mistakes: PW.Views.Mistakes,
      settings: PW.Views.Settings
    };
    const subMap = {
      import: PW.Views.Libraries,
      'lib-detail': PW.Views.Libraries,
      'study-articles': PW.Views.StudyArticles,
      'mode-detail': PW.Views.ModeDetail,
      articles: PW.Views.Articles,
      'article-detail': PW.Views.Articles
    };
    const view = app.subView ? subMap[app.subView] : map[app.tab];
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

  app.startStudy = function (libId, mode, opts) {
    // 若已有速记层（如完成页「再来一轮」），先彻底清理，避免多层叠加导致退出失效
    if (app.studyCleanup || DOM.$('#study-host')) app.exitStudy();
    const options = opts || {};

    let session = null;
    if (options.resumeKey) {
      session = StudyService.restoreSession(app.state, options.resumeKey);
    } else if (options.restart !== true && options.resume !== false) {
      // 默认断点续学：该词库+模式+分组若已有未完成进度，直接接着学
      const key = StudyService.recordKey(libId, mode, options.groupIndex);
      session = StudyService.restoreSession(app.state, key);
    }
    if (!session) {
      try {
        session = StudyService.buildSession(app.state, libId, mode, {
          countdown: app.state.settings.countdown,
          shuffle: app.state.settings.shuffle,
          groupIndex: options.groupIndex
        });
      } catch (err) {
        DOM.toast(err.message || '无法开始速记', 'error');
        return;
      }
    } else {
      StudyService.saveProgress(app.state, session);
    }
    app.prefs.libId = session.libraryId;
    app.prefs.mode = session.mode;
    save();

    app.studyActive = true;
    app.studySession = session;
    DOM.$('#tabbar').style.display = 'none';
    const host = el('div', { id: 'study-host' });
    document.body.appendChild(host);
    app.studyCleanup = PW.Views.Study.mount(host, app, session);
  };

  app.exitStudy = function () {
    const session = app.studySession;
    if (session && !session.completed && StudyService.saveProgress) {
      StudyService.saveProgress(app.state, session);
      save();
    }
    const cleanup = app.studyCleanup;
    app.studyCleanup = null;
    app.studyActive = false;
    app.studySession = null;
    try {
      if (typeof cleanup === 'function') cleanup();
    } catch (err) { /* 退出流程不应被单个会话异常阻塞 */ }
    DOM.$$('#study-host').forEach(function (host) {
      if (host.parentNode) host.parentNode.removeChild(host);
    });
    const tabbar = DOM.$('#tabbar');
    if (tabbar) tabbar.style.display = '';
    try {
      renderCurrentView();
      refreshTabbar();
    } catch (err) { /* 兜底：至少保证退出速记层并恢复导航 */ }
  };

  function init() {
    app.state = Storage.ensureInitialized(BuiltinLists.getBuiltinLibraries());
    if (PW.Theme && PW.Theme.applyTheme) {
      PW.Theme.applyTheme(app.state.settings.theme || 'ink');
    }
    if (PW.ImageService && PW.ImageService.setCharacterStyle) {
      PW.ImageService.setCharacterStyle(app.state.settings.characterStyle || 'soft');
    }
    app.prefs = {
      libId: app.state.settings.lastLibId || (app.state.libraries[0] && app.state.libraries[0].id),
      mode: app.state.settings.lastMode || 1
    };
    if (app.state.settings.lastLibId !== app.prefs.libId || !app.state.settings.lastMode) save();
    renderCurrentView();

    // 关闭页面 / 切后台前落盘当前进度，避免直接关闭导致丢记录
    function flushProgress() {
      if (app.studyActive && app.studySession && !app.studySession.completed && StudyService.saveProgress) {
        try {
          StudyService.saveProgress(app.state, app.studySession);
          Storage.save(app.state);
        } catch (err) { /* 页面卸载时存储可能不可用 */ }
      }
    }
    if (typeof window !== 'undefined' && window.addEventListener) {
      window.addEventListener('pagehide', flushProgress);
      window.addEventListener('beforeunload', flushProgress);
    }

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
