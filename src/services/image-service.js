(function (root, factory) {
  const deps = {
    Config: root.PW && root.PW.Config,
    Id: root.PW && root.PW.Id
  };
  const api = factory(deps);
  root.PW = root.PW || {};
  root.PW.ImageService = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (deps) {
  'use strict';

  const Config = deps.Config || (typeof require === 'function' ? require('../config.js') : null);
  const Id = deps.Id || (typeof require === 'function' ? require('../utils/id.js') : null);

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
    const c = palette.deco;
    ctx.save();
    ctx.globalAlpha = minimal ? 0.10 : 0.16;
    ctx.strokeStyle = c;
    ctx.fillStyle = c;

    if (scene === 'city' || scene === 'work' || scene === 'school') {
      const count = minimal ? 3 : 6;
      for (let i = 0; i < count; i += 1) {
        const bw = size * (0.06 + rand() * 0.08);
        const bh = size * (0.08 + rand() * 0.18);
        const bx = size * (0.06 + rand() * 0.82);
        roundRect(ctx, bx, size - bh - size * 0.06, bw, bh, 6);
        ctx.fill();
      }
    } else if (scene === 'nature' || scene === 'health' || scene === 'family') {
      ctx.beginPath();
      ctx.arc(size * 0.25, size * 1.05, size * 0.42, Math.PI, 0);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(size * 0.82, size * 1.05, size * 0.32, Math.PI, 0);
      ctx.fill();
    } else if (scene === 'weather' || scene === 'emotion' || scene === 'abstract') {
      for (let i = 0; i < (minimal ? 2 : 4); i += 1) {
        ctx.beginPath();
        ctx.arc(size * (0.15 + rand() * 0.7), size * (0.15 + rand() * 0.7), size * (0.03 + rand() * 0.06), 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (scene === 'tech' || scene === 'sports' || scene === 'travel') {
      ctx.lineWidth = Math.max(2, size * 0.008);
      for (let i = 0; i < (minimal ? 3 : 6); i += 1) {
        const x1 = size * rand();
        const y1 = size * rand();
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x1 + size * (0.06 + rand() * 0.12), y1 + size * (0.04 + rand() * 0.1));
        ctx.stroke();
      }
    } else {
      for (let i = 0; i < (minimal ? 3 : 7); i += 1) {
        ctx.beginPath();
        ctx.arc(size * rand(), size * rand(), size * (0.012 + rand() * 0.028), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    drawSparkle(ctx, size * 0.14, size * 0.14, size * (minimal ? 0.018 : 0.03), palette.ink);
    if (!minimal) {
      drawSparkle(ctx, size * 0.87, size * 0.22, size * 0.022, palette.ink);
      drawSparkle(ctx, size * 0.82, size * 0.84, size * 0.016, palette.ink);
    }
  }

  function drawEmoji(ctx, emoji, x, y, fontSize, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.font = fontSize + 'px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji","Twemoji Mozilla",sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(40, 30, 70, 0.16)';
    ctx.shadowBlur = fontSize * 0.12;
    ctx.shadowOffsetY = fontSize * 0.06;
    ctx.fillText(emoji, x, y);
    ctx.restore();
  }

  function render(word, options) {
    const opts = options || {};
    const size = opts.size || Config.imageSize;
    const style = opts.style || 'vivid';
    const minimal = style === 'minimal';
    const scene = word.scene || 'abstract';
    const palette = getPalette(scene);
    const rand = Id.seededRandom((word.id || '') + '|' + (word.en || '') + '|' + (word.emoji || ''));
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';

    // 背景渐变
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, palette.a);
    grad.addColorStop(1, palette.b);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // 中央柔光
    const glow = ctx.createRadialGradient(size * 0.5, size * 0.46, size * 0.05, size * 0.5, size * 0.46, size * 0.46);
    glow.addColorStop(0, 'rgba(255,255,255,0.72)');
    glow.addColorStop(0.7, 'rgba(255,255,255,0.18)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, size, size);

    drawDecor(ctx, scene, size, rand, palette, minimal);

    // 主体圆形光环
    ctx.save();
    ctx.beginPath();
    ctx.arc(size * 0.5, size * 0.5, size * (minimal ? 0.31 : 0.33), 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.42)';
    ctx.fill();
    ctx.lineWidth = size * 0.006;
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.stroke();
    ctx.restore();

    // 主语义图像（emoji）
    drawEmoji(ctx, word.emoji || '✨', size * 0.5, size * 0.5, size * (minimal ? 0.42 : 0.46), 1);

    if (!minimal) {
      // 两个随机的呼应小元素，丰富画面但不加文字
      const accents = ['✨', '✦', '💫', '🌟'];
      drawEmoji(ctx, accents[Math.floor(rand() * accents.length)], size * 0.22, size * 0.28, size * 0.085, 0.9);
      drawEmoji(ctx, accents[Math.floor(rand() * accents.length)], size * 0.80, size * 0.74, size * 0.07, 0.85);
    }

    // 柔和描边
    ctx.save();
    roundRect(ctx, 2, 2, size - 4, size - 4, size * 0.085);
    ctx.lineWidth = size * 0.008;
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.stroke();
    ctx.restore();

    return canvas.toDataURL('image/png');
  }

  function getImage(word, options) {
    const opts = options || {};
    const style = opts.style || 'vivid';
    if (word.customImage) return word.customImage;
    const key = [word.id || word.en, word.emoji, word.scene, style, opts.size || Config.imageSize].join('|');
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

  return { PALETTES, getPalette, render, getImage, clearCache, compressFile };
});
