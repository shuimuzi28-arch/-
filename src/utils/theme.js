(function (root, factory) {
  const deps = { Config: root.PW && root.PW.Config };
  const api = factory(deps);
  root.PW = root.PW || {};
  root.PW.Theme = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (deps) {
  'use strict';

  const Config = deps.Config || (typeof require === 'function' ? require('../config.js') : null);
  const themes = (Config && Config.themes) || [];
  const byId = Object.create(null);
  themes.forEach(function (t) { byId[t.id] = t; });

  function getTheme(id) {
    return byId[id] || byId.ink || themes[0] || null;
  }

  function applyTheme(id) {
    const theme = getTheme(id);
    if (!theme) return null;
    if (typeof document !== 'undefined' && document.documentElement) {
      const style = document.documentElement.style;
      Object.keys(theme.vars).forEach(function (k) {
        style.setProperty(k, theme.vars[k]);
      });
      // 主题色跟随 Hero 主色，同步手机状态栏
      const meta = document.querySelector && document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', theme.vars['--hero-bg'] || theme.vars['--primary']);
      const status = document.querySelector && document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');
      if (status) {
        status.setAttribute('content', theme.vars['--hero-ink'] === '#FFFFFF' ? 'black-translucent' : 'default');
      }
    }
    return theme;
  }

  return { themes: themes, getTheme: getTheme, applyTheme: applyTheme };
});
