(function (root, factory) {
  const deps = {
    Config: root.PW && root.PW.Config,
    Id: root.PW && root.PW.Id,
    PoseCatalog: root.PW && root.PW.PoseCatalog
  };
  const api = factory(deps);
  root.PW = root.PW || {};
  root.PW.ImageService = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (deps) {
  'use strict';

  const Config = deps.Config || (typeof require === 'function' ? require('../config.js') : null);
  const Id = deps.Id || (typeof require === 'function' ? require('../utils/id.js') : null);
  const PoseCatalog = deps.PoseCatalog || (typeof require === 'function' ? require('../data/pose-catalog.js') : null);

  const PALETTES = {
    food:     { a: '#FFF0D9', b: '#FFD3A5', glow: '#FFB36B', deco: '#E58A4B', ink: '#9A4B20' },
    nature:   { a: '#E6F9E9', b: '#B6E8C3', glow: '#7FD49B', deco: '#4AA76E', ink: '#246B45' },
    animal:   { a: '#FFF3E0', b: '#FFD8A8', glow: '#F7BA75', deco: '#D98E45', ink: '#8A4F1D' },
    city:     { a: '#E8EDFF', b: '#C4D1FB', glow: '#9BB2F6', deco: '#6C84D9', ink: '#394D94' },
    school:   { a: '#E9F5FF', b: '#C3E2FE', glow: '#8DC6F7', deco: '#5A9FD8', ink: '#2B6499' },
    tech:     { a: '#E7F6FF', b: '#C9EAFF', glow: '#8ED6F8', deco: '#4DA9D6', ink: '#1D6689' },
    travel:   { a: '#E6F7FF', b: '#BEE5FA', glow: '#8AD0F2', deco: '#4E9FC9', ink: '#246485' },
    body:     { a: '#FFF0F3', b: '#FFD1DD', glow: '#F79CB5', deco: '#DE6D90', ink: '#943D5C' },
    emotion:  { a: '#FFF0F6', b: '#FFD0E8', glow: '#F6A0D0', deco: '#D96CAE', ink: '#8B3B74' },
    sports:   { a: '#E9FBF2', b: '#BFF2D9', glow: '#7BE3B4', deco: '#3DBF8C', ink: '#187757' },
    weather:  { a: '#EAF4FF', b: '#C9E0FF', glow: '#9CC7FA', deco: '#5F9BE0', ink: '#2A5FA3' },
    home:     { a: '#FFF6E9', b: '#FCE1BF', glow: '#F7C58B', deco: '#D99B58', ink: '#8A5723' },
    work:     { a: '#EEF0FF', b: '#D4D8FF', glow: '#ADB5FA', deco: '#7B85E0', ink: '#444C9C' },
    fashion:  { a: '#FDEEFF', b: '#F3D0FF', glow: '#E0A5F7', deco: '#C073DE', ink: '#793D93' },
    health:   { a: '#EAFBF6', b: '#C3F0E2', glow: '#85DEBE', deco: '#42BA94', ink: '#1A7B61' },
    abstract: { a: '#F3EEFF', b: '#DDD0FF', glow: '#BBA6FA', deco: '#8F74E0', ink: '#54409B' },
    family:   { a: '#FFF1ED', b: '#FFD6CC', glow: '#F9A995', deco: '#DE7D66', ink: '#94442F' }
  };

  const cache = new Map();
  let currentCharacterStyle = 'soft';

  function setCharacterStyle(style) {
    const next = style === 'none' || style === 'castle' ? style : 'soft';
    if (next !== currentCharacterStyle) {
      currentCharacterStyle = next;
      cache.clear();
    }
  }

  function getCharacterStyle() {
    return currentCharacterStyle;
  }

  function getPose(word, options) {
    const opts = options || {};
    const style = opts.characterStyle || currentCharacterStyle;
    if (style === 'none' || !PoseCatalog || (word && word.customImage)) {
      return { enabled: false };
    }
    const info = PoseCatalog.selectPose(word || {});
    const dir = (Config && Config.poseAssetDir) || 'assets/character/poses-soft/';
    return {
      enabled: true,
      comboId: info.comboId,
      src: dir + info.comboId + '.webp',
      layout: info.layoutCfg,
      layoutId: info.layout,
      pose: info.pose,
      face: info.face,
      height: info.height
    };
  }

  function getPalette(scene) {
    return PALETTES[scene] || PALETTES.abstract;
  }

  function roundRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function drawSparkle(ctx, x, y, size, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.quadraticCurveTo(size * 0.18, -size * 0.18, size, 0);
    ctx.quadraticCurveTo(size * 0.18, size * 0.18, 0, size);
    ctx.quadraticCurveTo(-size * 0.18, size * 0.18, -size, 0);
    ctx.quadraticCurveTo(-size * 0.18, -size * 0.18, 0, -size);
    ctx.fill();
    ctx.restore();
  }

  function drawDecor(ctx, scene, size, rand, palette, minimal) {
    // 简约风：仅保留极淡的场景几何底纹，无星芒与多余点缀
    if (minimal) return;
    const c = palette.deco;
    ctx.save();
    ctx.globalAlpha = 0.07;
    ctx.fillStyle = c;
    if (scene === 'city' || scene === 'work' || scene === 'school') {
      for (let i = 0; i < 4; i += 1) {
        const bw = size * (0.07 + rand() * 0.07);
        const bh = size * (0.08 + rand() * 0.14);
        const bx = size * (0.08 + rand() * 0.78);
        roundRect(ctx, bx, size - bh - size * 0.08, bw, bh, 6);
        ctx.fill();
      }
    } else if (scene === 'nature' || scene === 'health' || scene === 'family') {
      ctx.beginPath();
      ctx.arc(size * 0.25, size * 1.05, size * 0.42, Math.PI, 0);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(size * 0.82, size * 1.05, size * 0.32, Math.PI, 0);
      ctx.fill();
    } else {
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.arc(size * (0.15 + rand() * 0.7), size * (0.15 + rand() * 0.7), size * (0.03 + rand() * 0.05), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawEmoji(ctx, emoji, x, y, fontSize) {
    ctx.save();
    ctx.font = fontSize + 'px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji","Twemoji Mozilla",sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(emoji, x, y);
    ctx.restore();
  }

  function render(word, options) {
    const opts = options || {};
    const size = opts.size || Config.imageSize;
    const style = opts.style || 'minimal';
    const minimal = style === 'minimal';
    const scene = word.scene || 'abstract';
    const palette = getPalette(scene);
    const rand = Id.seededRandom((word.id || '') + '|' + (word.en || '') + '|' + (word.emoji || ''));
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';

    // 人物互动合成：Canvas 只绘制底色/白圆/物件，人物层由 DOM 叠加，兼容 file://
    const poseInfo = opts.compose ? getPose(word, opts) : null;
    if (poseInfo && poseInfo.enabled) {
      const L = poseInfo.layout;
      ctx.fillStyle = palette.a;
      ctx.fillRect(0, 0, size, size);
      ctx.save();
      ctx.beginPath();
      ctx.arc(size * 0.5, size * 0.5, size * 0.36, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.lineWidth = Math.max(2, size * 0.005);
      ctx.strokeStyle = palette.b;
      ctx.stroke();
      ctx.restore();

      if (L.propSize > 0) {
        ctx.save();
        ctx.globalAlpha = 0.42;
        drawSparkle(ctx, size * 0.17, size * 0.22, size * 0.016, palette.deco);
        drawSparkle(ctx, size * 0.84, size * 0.28, size * 0.013, palette.deco);
        drawSparkle(ctx, size * 0.80, size * 0.78, size * 0.011, palette.deco);
        ctx.restore();
        drawEmoji(ctx, word.emoji || '✨', size * L.propX, size * L.propY, size * L.propSize);
      }

      ctx.save();
      roundRect(ctx, 2, 2, size - 4, size - 4, size * 0.06);
      ctx.lineWidth = Math.max(2, size * 0.005);
      ctx.strokeStyle = palette.b;
      ctx.stroke();
      ctx.restore();
      return canvas.toDataURL('image/png');
    }

    // 纯色浅底，简约无渐变
    ctx.fillStyle = palette.a;
    ctx.fillRect(0, 0, size, size);

    drawDecor(ctx, scene, size, rand, palette, minimal);

    // 中央细描边圆
    ctx.save();
    ctx.beginPath();
    ctx.arc(size * 0.5, size * 0.5, size * 0.32, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.lineWidth = Math.max(2, size * 0.005);
    ctx.strokeStyle = palette.b;
    ctx.stroke();
    ctx.restore();

    // 主语义图像（emoji），画面不含任何文字
    drawEmoji(ctx, word.emoji || '✨', size * 0.5, size * 0.5, size * 0.44);

    // 极细外框
    ctx.save();
    roundRect(ctx, 2, 2, size - 4, size - 4, size * 0.06);
    ctx.lineWidth = Math.max(2, size * 0.005);
    ctx.strokeStyle = palette.b;
    ctx.stroke();
    ctx.restore();

    return canvas.toDataURL('image/png');
  }

  function getImage(word, options) {
    const opts = options || {};
    if (word.customImage) return word.customImage;
    const charStyle = opts.characterStyle || currentCharacterStyle;
    const key = [word.id || word.en, word.emoji, word.scene, opts.style || 'minimal',
      opts.size || Config.imageSize, opts.compose ? 'compose:' + charStyle : 'plain'].join('|');
    if (cache.has(key)) return cache.get(key);
    const url = render(word, opts);
    if (url) cache.set(key, url);
    return url;
  }

  function clearCache() {
    cache.clear();
  }

  function compressFile(file, maxSize) {
    return new Promise(function (resolve, reject) {
      if (!file) return reject(new Error('未选择图片'));
      const reader = new FileReader();
      reader.onerror = function () { reject(new Error('读取图片失败')); };
      reader.onload = function () {
        const img = new Image();
        img.onerror = function () { reject(new Error('图片解析失败')); };
        img.onload = function () {
          const limit = maxSize || 360;
          const scale = Math.min(1, limit / Math.max(img.width, img.height));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', 0.82));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  return {
    PALETTES, getPalette, render, getImage, clearCache, compressFile,
    setCharacterStyle, getCharacterStyle, getPose
  };
});
