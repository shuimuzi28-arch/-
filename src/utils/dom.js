(function (root, factory) {
  const api = factory();
  root.PW = root.PW || {};
  root.PW.DOM = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function $(selector, scope) {
    return (scope || document).querySelector(selector);
  }

  function $$(selector, scope) {
    return Array.prototype.slice.call((scope || document).querySelectorAll(selector));
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const SVG_TAGS = new Set(['svg', 'circle', 'path', 'rect', 'line', 'polyline', 'polygon', 'g', 'defs', 'linearGradient', 'stop']);

  function el(tag, attrs, children) {
    const node = SVG_TAGS.has(tag) ? document.createElementNS(SVG_NS, tag) : document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (key) {
      const value = attrs[key];
      if (value == null) return;
      if (key === 'class') {
        if (SVG_TAGS.has(tag)) node.setAttribute('class', value);
        else node.className = value;
      }
      else if (key === 'text') node.textContent = value;
      else if (key === 'html') node.innerHTML = value;
      else if (key.slice(0, 2) === 'on' && typeof value === 'function') {
        node.addEventListener(key.slice(2).toLowerCase(), value);
      } else if (key === 'dataset' && typeof value === 'object') {
        Object.keys(value).forEach(function (dk) { node.dataset[dk] = value[dk]; });
      } else {
        node.setAttribute(key, String(value));
      }
    });
    (Array.isArray(children) ? children : [children]).forEach(function (child) {
      if (child == null || child === false) return;
      node.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
    });
    return node;
  }

  let toastTimer = null;
  function toast(message, type) {
    let host = $('#toast-host');
    if (!host) {
      host = el('div', { id: 'toast-host', class: 'toast-host', 'aria-live': 'polite' });
      document.body.appendChild(host);
    }
    host.innerHTML = '<div class="toast toast--' + (type || 'info') + '">' + escapeHtml(message) + '</div>';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      host.innerHTML = '';
    }, 2400);
  }

  function closeSheet() {
    const host = $('#sheet-host');
    if (!host) return;
    host.innerHTML = '';
    host.classList.remove('is-open');
  }

  function openSheet(contentNode, options) {
    let host = $('#sheet-host');
    if (!host) {
      host = el('div', { id: 'sheet-host', class: 'sheet-host' });
      document.body.appendChild(host);
    }
    const opts = options || {};
    host.innerHTML = '';
    const backdrop = el('div', { class: 'sheet-backdrop' });
    const panel = el('div', { class: 'sheet-panel' + (opts.wide ? ' sheet-panel--wide' : '') }, [
      el('div', { class: 'sheet-handle' }),
      contentNode
    ]);
    backdrop.addEventListener('click', closeSheet);
    host.appendChild(backdrop);
    host.appendChild(panel);
    requestAnimationFrame(function () {
      if (host.firstChild) host.classList.add('is-open');
    });
    return panel;
  }

  function confirmDialog(title, message, confirmText, danger) {
    return new Promise(function (resolve) {
      let settled = false;
      function done(value) {
        if (settled) return;
        settled = true;
        closeSheet();
        resolve(value);
      }
      const panel = el('div', { class: 'sheet-body' }, [
        el('h3', { class: 'sheet-title', text: title }),
        el('p', { class: 'sheet-desc', text: message }),
        el('div', { class: 'sheet-actions' }, [
          el('button', {
            class: 'btn btn--ghost', type: 'button', text: '取消',
            onclick: function () { done(false); }
          }),
          el('button', {
            class: 'btn ' + (danger ? 'btn--danger' : 'btn--primary'), type: 'button',
            text: confirmText || '确定',
            onclick: function () { done(true); }
          })
        ])
      ]);
      openSheet(panel);
      const host = $('#sheet-host');
      if (host) {
        host.addEventListener('click', function once(ev) {
          if (ev.target.classList && ev.target.classList.contains('sheet-backdrop')) {
            host.removeEventListener('click', once);
            done(false);
          }
        });
      }
    });
  }

  function haptic(ms) {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try { navigator.vibrate(ms || 12); } catch (err) { /* ignore */ }
    }
  }

  function formatDate(ts) {
    if (!ts) return '';
    const d = new Date(ts);
    const pad = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  function download(filename, content, mime) {
    const blob = new Blob([content], { type: mime || 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = el('a', { href: url, download: filename });
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 200);
  }

  return { $, $$, el, escapeHtml, toast, openSheet, closeSheet, confirmDialog, haptic, formatDate, download };
});
