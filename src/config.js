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
    imageStyle: 'vivid',
    autoAdvanceAfterFeedback: true
  });

  return {
    appName: '闪记词',
    subtitle: '一图一词 · 3 秒速记',
    version: '1.0.0',
    storageKey: 'flashword.v1',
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
