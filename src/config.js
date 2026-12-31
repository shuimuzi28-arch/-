(function (root, factory) {
  const api = factory();
  root.PW = root.PW || {};
  root.PW.Config = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const MODES = [
    { id: 1, name: '全显速记', label: '英文 + 中文 + 图片', tag: '全显示', quiz: false },
    { id: 2, name: '英图联想', label: '英文 + 图片', tag: '英 + 图', quiz: false },
    { id: 3, name: '纯英回想', label: '只显示英文', tag: '仅英文', quiz: false },
    { id: 4, name: '看英选图', label: '根据英文选图片', tag: '英选图', quiz: true },
    { id: 5, name: '看图选英', label: '根据图片选英文', tag: '图选英', quiz: true }
  ];

  const DEFAULT_SETTINGS = Object.freeze({
    countdown: 3,
    shuffle: true,
    removeOnCorrect: false,
    imageStyle: 'minimal',
    characterStyle: 'soft',
    theme: 'ink',
    showHints: false,
    autoAdvanceAfterFeedback: true
  });

  const CHARACTERS = [
    { id: 'soft', name: '柔光公主', desc: '默认 · 姿势动作配图', avatar: 'assets/character/corner-480.png' },
    { id: 'castle', name: '城堡公主', desc: '陪学头像 · 沿用姿势配图', avatar: 'assets/character/preview.png' },
    { id: 'none', name: '不使用人物', desc: '仅保留原词义图', avatar: '' }
  ];

  // 六套保留主题（A/B/E/H/J/K），色值与 theme-preview.html 一致
  const THEMES = [
    {
      id: 'ink', code: 'A', name: '墨白极简', desc: '黑白灰 + 1px 细边框',
      sw: ['#F7F7F8', '#FFFFFF', '#161618', '#E4E4E8'],
      vars: {
        '--bg': '#F7F7F8', '--surface': '#FFFFFF', '--surface-2': '#F1F1F3',
        '--ink': '#161618', '--ink-2': '#6E6E76', '--ink-3': '#A0A0A8',
        '--primary': '#1C1C1E', '--primary-dark': '#000000', '--primary-soft': '#ECECEF',
        '--on-primary': '#FFFFFF', '--border': '#E4E4E8', '--radius': '12px',
        '--shadow': 'none', '--shadow-sm': 'none',
        '--hero-bg': '#161618', '--hero-ink': '#FFFFFF',
        '--img-tint': '#F0F0F2', '--img-ring': '#FFFFFF',
        '--bg-grad': 'none', '--hero-grad': 'none'
      }
    },
    {
      id: 'paper', code: 'B', name: '暖纸手账', desc: '米纸底 + 陶土橙 + 温润圆角',
      sw: ['#F6F1E7', '#FFFDF8', '#C66345', '#3B322A'],
      vars: {
        '--bg': '#F6F1E7', '--surface': '#FFFDF8', '--surface-2': '#EFE7D8',
        '--ink': '#3B322A', '--ink-2': '#827364', '--ink-3': '#B3A494',
        '--primary': '#C66345', '--primary-dark': '#A44F35', '--primary-soft': '#F8E6DD',
        '--on-primary': '#FFFFFF', '--border': '#E6DAC8', '--radius': '16px',
        '--shadow': '0 2px 8px rgba(90,65,40,.05)', '--shadow-sm': '0 1px 4px rgba(90,65,40,.04)',
        '--hero-bg': '#EFE3D0', '--hero-ink': '#3B322A',
        '--img-tint': '#F5ECDF', '--img-ring': '#FFFDF8',
        '--bg-grad': 'none', '--hero-grad': 'none'
      }
    },
    {
      id: 'academy', code: 'E', name: '学院藏蓝', desc: '白纸 + 藏青 · 备考书卷气',
      sw: ['#F3F5F9', '#FFFFFF', '#2B548F', '#1B365D'],
      vars: {
        '--bg': '#F3F5F9', '--surface': '#FFFFFF', '--surface-2': '#E8EDF6',
        '--ink': '#1B2C49', '--ink-2': '#667794', '--ink-3': '#A1AFC6',
        '--primary': '#2B548F', '--primary-dark': '#1E3E6E', '--primary-soft': '#E2EAF7',
        '--on-primary': '#FFFFFF', '--border': '#DCE3F0', '--radius': '10px',
        '--shadow': 'none', '--shadow-sm': 'none',
        '--hero-bg': '#1B365D', '--hero-ink': '#FFFFFF',
        '--img-tint': '#EDF2FA', '--img-ring': '#FFFFFF',
        '--bg-grad': 'none', '--hero-grad': 'none'
      }
    },
    {
      id: 'castle', code: 'H', name: '城堡晴空', desc: '晴空蓝 + 玫瑰红点缀',
      sw: ['#EDF4FC', '#2C5C93', '#C0394B', '#E5BF72'],
      vars: {
        '--bg': '#EDF4FC', '--surface': '#FFFFFF', '--surface-2': '#E0EBF8',
        '--ink': '#1C3A5E', '--ink-2': '#5E7C9E', '--ink-3': '#9DB4CE',
        '--primary': '#C0394B', '--primary-dark': '#9E2C3C', '--primary-soft': '#F9E6E8',
        '--on-primary': '#FFFFFF', '--border': '#D6E4F5', '--radius': '14px',
        '--shadow': 'none', '--shadow-sm': 'none',
        '--hero-bg': '#2C5C93', '--hero-ink': '#FFFFFF',
        '--img-tint': '#EAF1F9', '--img-ring': '#FFFFFF',
        '--bg-grad': 'none', '--hero-grad': 'none'
      }
    },
    {
      id: 'dawn', code: 'J', name: '玫瑰晨曦', desc: '粉橙奶油渐变 · 柔和',
      sw: ['#FFE6E8', '#FFF1E4', '#D9485F', '#F09A7B'],
      vars: {
        '--bg': '#FFF6F2', '--surface': '#FFFFFF', '--surface-2': '#FBECE8',
        '--ink': '#4A2C34', '--ink-2': '#8B6570', '--ink-3': '#BCA0A8',
        '--primary': '#C63D54', '--primary-dark': '#A52E43', '--primary-soft': '#FBE6E9',
        '--on-primary': '#FFFFFF', '--border': '#F0DCD9', '--radius': '16px',
        '--shadow': '0 3px 12px rgba(190,80,90,.07)', '--shadow-sm': '0 1px 4px rgba(190,80,90,.05)',
        '--hero-bg': '#D9485F', '--hero-ink': '#FFFFFF',
        '--img-tint': '#FBECEA', '--img-ring': '#FFFFFF',
        '--bg-grad': 'linear-gradient(165deg,#FFE6E8 0%,#FFF1E4 52%,#FFFBF6 100%)',
        '--hero-grad': 'linear-gradient(135deg,#D9485F 0%,#F09A7B 100%)'
      }
    },
    {
      id: 'skyline', code: 'K', name: '城堡暮蓝', desc: '蓝紫渐变 · 梦幻',
      sw: ['#DFECFB', '#EDE4FA', '#315C9B', '#7C6BC4'],
      vars: {
        '--bg': '#EDF4FC', '--surface': '#FFFFFF', '--surface-2': '#E6EAF9',
        '--ink': '#223558', '--ink-2': '#62749B', '--ink-3': '#A0AECB',
        '--primary': '#3A5BA0', '--primary-dark': '#2B4782', '--primary-soft': '#E2E9F9',
        '--on-primary': '#FFFFFF', '--border': '#D9E1F2', '--radius': '16px',
        '--shadow': '0 3px 12px rgba(60,90,160,.07)', '--shadow-sm': '0 1px 4px rgba(60,90,160,.05)',
        '--hero-bg': '#315C9B', '--hero-ink': '#FFFFFF',
        '--img-tint': '#EAF0FA', '--img-ring': '#FFFFFF',
        '--bg-grad': 'linear-gradient(165deg,#DFECFB 0%,#EDE4FA 100%)',
        '--hero-grad': 'linear-gradient(135deg,#315C9B 0%,#7C6BC4 100%)'
      }
    }
  ];

  return {
    appName: '闪记词',
    subtitle: '一图一词 · 3 秒速记',
    version: '1.5.1',
    builtinVocabVersion: 3,
    storageKey: 'flashword.v1',
    groupSize: 100,
    characters: CHARACTERS,
    themes: THEMES,
    poseAssetDir: 'assets/character/poses-soft/',
    defaultCountdown: 3,
    countdownOptions: [2, 3, 5],
    feedbackMs: 600,
    swipeThreshold: 55,
    quizOptionCount: 4,
    imageSize: 440,
    modes: MODES,
    defaultSettings: DEFAULT_SETTINGS,
    mistakeLibraryId: 'lib_mistakes',
    sceneNames: [
      'food', 'nature', 'animal', 'city', 'school', 'tech',
      'travel', 'body', 'emotion', 'sports', 'weather', 'home',
      'work', 'fashion', 'health', 'abstract', 'family'
    ]
  };
});
