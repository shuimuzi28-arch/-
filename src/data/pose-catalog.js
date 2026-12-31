(function (root, factory) {
  const api = factory();
  root.PW = root.PW || {};
  root.PW.PoseCatalog = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // 12 个固定姿势
  const POSES = [
    { id: 'stand',    name: '站姿',       ic: '🧍' },
    { id: 'wave',     name: '挥手',       ic: '👋' },
    { id: 'hold',     name: '双手捧',     ic: '🤲' },
    { id: 'point',    name: '单手指',     ic: '👉' },
    { id: 'jump',     name: '跳跃',       ic: '🦘' },
    { id: 'squat',    name: '蹲下',       ic: '🪑' },
    { id: 'run',      name: '奔跑',       ic: '🏃' },
    { id: 'think',    name: '托腮思考',   ic: '🤔' },
    { id: 'hide',     name: '捂脸',       ic: '🙈' },
    { id: 'serious',  name: '抱胸',       ic: '🙅' },
    { id: 'tired',    name: '疲惫倚靠',   ic: '😴' },
    { id: 'surprise', name: '张手惊讶',   ic: '😲' }
  ];

  // 5 种固定表情
  const FACES = [
    { id: 'smile',   name: '微笑',     e: '😊' },
    { id: 'wink',    name: '眨眼',     e: '😉' },
    { id: 'stern',   name: '严肃',     e: '😐' },
    { id: 'open',    name: '张嘴惊讶', e: '😮' },
    { id: 'sad',     name: '委屈难过', e: '😢' }
  ];

  // 3 档身高 / 高度
  const HEIGHTS = [
    { id: 'tall', name: '高挑', desc: '身形修长、画面占比高' },
    { id: 'mid',  name: '标准', desc: '自然比例' },
    { id: 'low',  name: '低姿', desc: '蹲坐蜷缩、占比低' }
  ];

  // 4 套构图模板：人物与词义物件严格分区，零遮挡（440×440 画布比例）
  // 人物素材宽高比 2:3，因此实际高度 = pw * 1.5；所有坐标按该高度核算
  const LAYOUTS = {
    guide: {
      id: 'guide', name: '指引式',
      // 人物 bbox: x 0.06~0.46, y 0.38~0.98；物件 bbox: x 0.55~0.89, y 0.11~0.45
      px: 0.06, py: 0.38, pw: 0.40,
      propX: 0.72, propY: 0.28, propSize: 0.34
    },
    interact: {
      id: 'interact', name: '互动式',
      // 人物 bbox: x 0.06~0.48, y 0.35~0.98；物件 bbox: x 0.55~0.89, y 0.39~0.73
      // 物件位于胸前双手前方，与手势等高且不被裙摆遮挡
      px: 0.06, py: 0.35, pw: 0.42,
      propX: 0.72, propY: 0.56, propSize: 0.34
    },
    act: {
      id: 'act', name: '演出式',
      // 人物在左下演出，词义物件在右上，保持 34% 且零重叠、不裁脚
      px: 0.08, py: 0.30, pw: 0.44,
      propX: 0.76, propY: 0.24, propSize: 0.34
    },
    pure: {
      id: 'pure', name: '纯物件式',
      px: 0, py: 0, pw: 0,
      propX: 0.50, propY: 0.50, propSize: 0.44
    }
  };

  // 54 个实际生成的固定组合（pose_face_height）
  const COMBOS = [
    'stand_smile_tall', 'stand_smile_mid', 'stand_stern_mid', 'stand_sad_low', 'stand_wink_tall',
    'wave_smile_mid', 'wave_wink_mid', 'wave_open_mid', 'wave_smile_tall', 'wave_smile_low',
    'hold_smile_mid', 'hold_stern_mid', 'hold_open_mid', 'hold_smile_tall', 'hold_smile_low',
    'point_open_mid', 'point_stern_mid', 'point_smile_mid', 'point_stern_tall', 'point_stern_low',
    'jump_open_tall', 'jump_smile_tall', 'jump_wink_tall', 'jump_open_mid',
    'squat_smile_low', 'squat_stern_low', 'squat_sad_low', 'squat_open_low',
    'run_open_mid', 'run_stern_mid', 'run_smile_tall', 'run_smile_mid',
    'think_stern_mid', 'think_smile_mid', 'think_sad_low', 'think_stern_tall',
    'hide_sad_low', 'hide_smile_low', 'hide_stern_low', 'hide_wink_low', 'hide_sad_mid',
    'serious_stern_mid', 'serious_stern_tall', 'serious_stern_low', 'serious_sad_mid', 'serious_open_mid',
    'tired_sad_low', 'tired_smile_low', 'tired_stern_low', 'tired_sad_mid',
    'surprise_open_mid', 'surprise_open_tall', 'surprise_open_low', 'surprise_smile_mid'
  ];

  const COMBO_SET = COmbosToSet(COMBOS);
  function COmbosToSet(list) {
    const s = Object.create(null);
    list.forEach(function (id) { s[id] = true; });
    return s;
  }

  function hasCombo(id) {
    return !!COMBO_SET[id];
  }

  function comboId(pose, face, height) {
    const id = [pose, face, height].join('_');
    if (COMBO_SET[id]) return id;
    // 依次回退：表情 → 身高 → 姿势，保证永远落在已生成的 54 张内
    const samePoseFace = COMBOS.filter(function (c) {
      const p = c.split('_');
      return p[0] === pose && p[1] === face;
    });
    if (samePoseFace.length) return samePoseFace[0];
    const samePose = COMBOS.filter(function (c) { return c.split('_')[0] === pose; });
    if (samePose.length) return samePose[0];
    return 'point_open_mid';
  }

  // 关键词覆盖（优先级从高到低）：中文 + 英文
  const OVERRIDES = [
    { k: '高|高大|高挑|长|tall|high|grow|rise|raise|increase| soaring', pose: 'stand', face: 'smile', height: 'tall', layout: 'act' },
    { k: '矮|低|短|小|蹲|蜷|short|low|small|tiny|little|squat|crouch|shrink|decrease|fall|drop', pose: 'squat', face: 'smile', height: 'low', layout: 'act' },
    { k: '跳|跃|腾空|jump|leap|hop|bounce', pose: 'jump', face: 'open', height: 'tall', layout: 'act' },
    { k: '跑|奔|冲|赶|run|race|jog|rush|chase|dash|hurry', pose: 'run', face: 'open', height: 'mid', layout: 'act' },
    { k: '指|指向|指出|指示|瞄准|选择|show|point|target|aim|choose|select|pick', pose: 'point', face: 'stern', height: 'mid', layout: 'guide' },
    { k: '拿|捧|抱|携带|带|给|送|举|hold|carry|bring|take|give|offer|deliver|lift', pose: 'hold', face: 'smile', height: 'mid', layout: 'interact' },
    { k: '挥手|招手|欢迎|再见|打招呼|wave|hello|welcome|goodbye|greet', pose: 'wave', face: 'smile', height: 'mid', layout: 'act' },
    { k: '捂|害羞|不好意思|躲|藏|遮|shy|bashful|hide|cover|embarrass|ashamed', pose: 'hide', face: 'sad', height: 'low', layout: 'act' },
    { k: '哭|流泪|难过|悲伤|委屈|害怕|恐惧|担心|cry|tear|weep|sad|sorrow|fear|afraid|scared|worry', pose: 'hide', face: 'sad', height: 'low', layout: 'act' },
    { k: '生气|愤怒|严禁|禁止|严肃|严格|生气|angry|rage|fury|forbid|ban|prohibit|strict|stern', pose: 'serious', face: 'stern', height: 'mid', layout: 'act' },
    { k: '累|疲惫|困|睡|休息|虚弱|tired|weary|exhaust|sleep|rest|weak|fatigue', pose: 'tired', face: 'sad', height: 'low', layout: 'act' },
    { k: '惊讶|吃惊|震惊|突然|惊喜|surprise|amaze|shock|astonish|sudden|wow', pose: 'surprise', face: 'open', height: 'mid', layout: 'act' },
    { k: '想|思考|考虑|记住|记忆|疑问|问题|主意|think|mind|brain|remember|memory|idea|question|wonder|consider', pose: 'think', face: 'stern', height: 'mid', layout: 'act' },
    { k: '微笑|笑|开心|快乐|高兴|喜欢|爱|庆祝|smile|laugh|happy|joy|glad|cheer|love|celebrate', pose: 'wave', face: 'smile', height: 'mid', layout: 'act' },
    { k: '眨眼|调皮|俏皮|wink|playful', pose: 'wave', face: 'wink', height: 'mid', layout: 'act' }
  ];

  // 按场景的默认配置（用于名词与未命中关键词的词）
  const SCENE_DEFAULTS = {
    food:     { pose: 'point',    face: 'open',  height: 'mid',  layout: 'guide' },
    travel:   { pose: 'point',    face: 'open',  height: 'mid',  layout: 'guide' },
    nature:   { pose: 'point',    face: 'smile', height: 'mid',  layout: 'guide' },
    animal:   { pose: 'point',    face: 'open',  height: 'mid',  layout: 'guide' },
    weather:  { pose: 'point',    face: 'open',  height: 'mid',  layout: 'guide' },
    home:     { pose: 'point',    face: 'smile', height: 'mid',  layout: 'guide' },
    city:     { pose: 'point',    face: 'smile', height: 'mid',  layout: 'guide' },
    fashion:  { pose: 'point',    face: 'smile', height: 'mid',  layout: 'guide' },
    school:   { pose: 'hold',     face: 'smile', height: 'mid',  layout: 'interact' },
    work:     { pose: 'hold',     face: 'stern', height: 'mid',  layout: 'interact' },
    tech:     { pose: 'hold',     face: 'smile', height: 'mid',  layout: 'interact' },
    health:   { pose: 'hold',     face: 'smile', height: 'mid',  layout: 'interact' },
    family:   { pose: 'point',    face: 'smile', height: 'mid',  layout: 'guide' },
    sports:   { pose: 'jump',     face: 'open',  height: 'tall', layout: 'act' },
    emotion:  { pose: 'surprise', face: 'open',  height: 'mid',  layout: 'act' },
    body:     { pose: 'point',    face: 'smile', height: 'mid',  layout: 'guide' },
    abstract: { pose: 'think',    face: 'stern', height: 'mid',  layout: 'act' }
  };

  // 纯抽象词：退回收藏原词义图，不用人物
  const PURE_WORDS = /^(important|necessary|result|consequence|effect|cause|percent|ratio|proportion|average|therefore|however|although|because|whether|perhaps|maybe|almost|already|still|yet|ever|never|during|between|through|without|within|against|among|toward|upon|according|general|particular|specific|certain|various|similar|different|equal|relative|absolute|main|major|minor)\b/i;

  function normalize(str) {
    return String(str || '').toLowerCase().trim();
  }

  function selectPose(word) {
    const en = normalize(word && word.en);
    const zh = String((word && word.zh) || '').trim();
    const text = en + ' ' + zh;
    const scene = (word && word.scene) || 'abstract';

    let picked = null;
    if (PURE_WORDS.test(en)) {
      picked = { pose: 'stand', face: 'smile', height: 'mid', layout: 'pure' };
    } else {
      for (let i = 0; i < OVERRIDES.length; i += 1) {
        const rule = OVERRIDES[i];
        const keys = rule.k.split('|');
        // 中文按子串匹配；英文必须整词匹配，避免 ban 命中 banana、low 命中 slow 等误判
        const hit = keys.some(function (k) {
          const key = k.trim();
          if (!key) return false;
          if (/^[\x20-\x7e]+$/.test(key)) {
            return new RegExp('\\b' + key + '\\b', 'i').test(en);
          }
          return zh.indexOf(key) !== -1;
        });
        if (hit) {
          picked = { pose: rule.pose, face: rule.face, height: rule.height, layout: rule.layout };
          break;
        }
      }
      if (!picked) {
        picked = SCENE_DEFAULTS[scene] || SCENE_DEFAULTS.abstract;
        picked = Object.assign({}, picked);
        // 抽象场景下未命中动作规则的具名词（如 gift 🎁）仍需显示词义物件
        if (scene === 'abstract' && picked.layout === 'act') {
          picked = Object.assign({}, picked, { pose: 'point', face: 'open', layout: 'guide' });
        }
      }
    }

    // 尊重词条手工指定
    if (word && word.pose && POSES.some(function (p) { return p.id === word.pose; })) picked.pose = word.pose;
    if (word && word.face && FACES.some(function (f) { return f.id === word.face; })) picked.face = word.face;
    if (word && word.height && HEIGHTS.some(function (h) { return h.id === word.height; })) picked.height = word.height;
    if (word && word.layout && LAYOUTS[word.layout]) picked.layout = word.layout;

    const id = comboId(picked.pose, picked.face, picked.height);
    const parts = id.split('_');
    return {
      pose: parts[0],
      face: parts[1],
      height: parts[2],
      layout: picked.layout,
      comboId: id,
      layoutCfg: LAYOUTS[picked.layout] || LAYOUTS.guide
    };
  }

  return {
    POSES: POSES,
    FACES: FACES,
    HEIGHTS: HEIGHTS,
    LAYOUTS: LAYOUTS,
    COMBOS: COMBOS,
    hasCombo: hasCombo,
    comboId: comboId,
    selectPose: selectPose
  };
});
