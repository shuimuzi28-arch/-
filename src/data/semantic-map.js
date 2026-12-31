(function (root, factory) {
  const deps = {
    Id: root.PW && root.PW.Id
  };
  const api = factory(deps);
  root.PW = root.PW || {};
  root.PW.SemanticMap = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (deps) {
  'use strict';

  const Id = deps.Id || (typeof require === 'function' ? require('../utils/id.js') : null);

  // [中文关键词, 英文关键词, emoji, 场景]
  const CONCEPTS = [
    ['苹果|果|apple|fruit', 'apple|fruit', '🍎', 'food'],
    ['香蕉|banana', 'banana', '🍌', 'food'],
    ['面包|蛋糕|糕点|bread|cake', 'bread|cake|pastry', '🍞', 'food'],
    ['水|饮料|liquid|water', 'water|liquid', '💧', 'food'],
    ['咖啡|茶|coffee|tea', 'coffee|tea', '☕', 'food'],
    ['牛奶|奶|milk|dairy', 'milk|dairy', '🥛', 'food'],
    ['米饭|米|稻|rice', 'rice', '🍚', 'food'],
    ['蛋|egg', 'egg', '🥚', 'food'],
    ['披萨|汉堡|pizza|burger', 'pizza|burger', '🍕', 'food'],
    ['肉|牛排|meat|beef', 'meat|beef|steak', '🥩', 'food'],
    ['鱼|海鲜|fish|seafood', 'fish|seafood', '🐟', 'food'],
    ['蔬菜|沙拉|vegetable|salad', 'vegetable|salad', '🥗', 'food'],
    ['甜|糖|蛋糕|dessert|sweet', 'dessert|sweet|candy', '🍰', 'food'],
    ['吃|食|eat|food', 'eat|food|dine', '🍽️', 'food'],
    ['喝|饮|drink', 'drink|sip', '🥤', 'food'],
    ['美味|好吃|delicious|tasty', 'delicious|tasty|savory', '😋', 'food'],
    ['饿|饥饿|hungry|starve', 'hungry|starve', '🍽️', 'food'],
    ['渴|thirsty', 'thirsty', '💧', 'food'],
    ['书|书籍|book|read', 'book|read|library', '📖', 'school'],
    ['笔|写|pen|pencil|write', 'pen|pencil|write', '✍️', 'school'],
    ['学校|校园|school|campus', 'school|campus', '🏫', 'school'],
    ['老师|教师|teacher|professor', 'teacher|professor|tutor', '👩‍🏫', 'school'],
    ['学生|student|pupil', 'student|pupil', '🧑‍🎓', 'school'],
    ['学习|知识|learn|study|knowledge', 'learn|study|knowledge', '📚', 'school'],
    ['考试|测试|exam|test|quiz', 'exam|test|quiz', '📝', 'school'],
    ['作业|论文|homework|thesis|essay', 'homework|thesis|essay', '📄', 'school'],
    ['语言|词汇|word|language|vocabulary', 'word|language|vocabulary', '🔤', 'school'],
    ['教育|学术|education|academic', 'education|academic', '🎓', 'school'],
    ['科学|实验|science|experiment', 'science|experiment|lab', '🔬', 'school'],
    ['音乐|歌曲|music|song', 'music|song|melody', '🎵', 'abstract'],
    ['艺术|绘画|画|art|paint', 'art|paint|draw', '🎨', 'abstract'],
    ['手机|电话|phone|telephone', 'phone|telephone', '📱', 'tech'],
    ['电脑|计算机|computer|laptop', 'computer|laptop|software', '💻', 'tech'],
    ['相机|照片|camera|photo', 'camera|photo|picture', '📷', 'tech'],
    ['网络|互联网|internet|online|web', 'internet|online|web|network', '🌐', 'tech'],
    ['信息|数据|data|information', 'data|information', '📊', 'tech'],
    ['技术|科技|technology|tech', 'technology|tech|digital', '⚙️', 'tech'],
    ['机器|机器人|machine|robot', 'machine|robot', '🤖', 'tech'],
    ['电|能量|electric|energy|power', 'electric|energy|power', '⚡', 'tech'],
    ['时钟|时间|clock|time|hour', 'clock|time|hour', '⏰', 'home'],
    ['钥匙|锁|key|lock', 'key|lock', '🔑', 'home'],
    ['门|door|gate', 'door|gate', '🚪', 'home'],
    ['窗|window', 'window', '🪟', 'home'],
    ['床|睡觉|bed|sleep', 'bed|sleep', '🛏️', 'home'],
    ['椅子|座|chair|seat', 'chair|seat', '🪑', 'home'],
    ['桌子|桌|table|desk', 'table|desk', '🍽️', 'home'],
    ['房子|家|房屋|house|home', 'house|home|room', '🏠', 'home'],
    ['家庭|父母|亲人|family|parent', 'family|parent|relative', '👨‍👩‍👧', 'family'],
    ['朋友|伙伴|friend|companion', 'friend|companion', '🤝', 'emotion'],
    ['婴儿|小孩|孩子|baby|child|kid', 'baby|child|kid|infant', '👶', 'family'],
    ['汽车|车|car|vehicle', 'car|vehicle|auto', '🚗', 'travel'],
    ['公交|bus', 'bus', '🚌', 'travel'],
    ['火车|地铁|train|subway', 'train|subway|metro', '🚆', 'travel'],
    ['飞机|航空|plane|air|flight', 'plane|air|flight', '✈️', 'travel'],
    ['船|海港|ship|boat|harbor', 'ship|boat|harbor|sail', '⛵', 'travel'],
    ['自行车|骑|bike|bicycle|cycle', 'bike|bicycle|cycle', '🚲', 'sports'],
    ['旅行|旅游|旅行|travel|trip|journey', 'travel|trip|journey|tour', '🧳', 'travel'],
    ['地图|路线|map|route|path', 'map|route|path|trail', '🗺️', 'travel'],
    ['到达|抵达|arrive|reach', 'arrive|reach', '🚉', 'travel'],
    ['太阳|阳光|sun|sunshine', 'sun|sunshine', '☀️', 'weather'],
    ['月亮|月|moon', 'moon', '🌙', 'weather'],
    ['雨|下雨|rain|wet', 'rain|wet', '🌧️', 'weather'],
    ['云|cloud', 'cloud', '☁️', 'weather'],
    ['雪|冰|snow|ice', 'snow|ice', '❄️', 'weather'],
    ['风|wind|breeze', 'wind|breeze', '🍃', 'weather'],
    ['热|炎热的|hot|warm|heat', 'hot|warm|heat', '🔥', 'weather'],
    ['冷|寒冷|cold|cool|freeze', 'cold|cool|freeze', '🥶', 'weather'],
    ['天气|气候|weather|climate', 'weather|climate', '🌤️', 'weather'],
    ['风暴|台风|storm|hurricane', 'storm|hurricane|tempest', '🌪️', 'weather'],
    ['树|森林|tree|forest|wood', 'tree|forest|wood', '🌳', 'nature'],
    ['花|花朵|flower|bloom|rose', 'flower|bloom|rose', '🌸', 'nature'],
    ['草|植物|grass|plant|leaf', 'grass|plant|leaf', '🌱', 'nature'],
    ['山|高山|hill|mountain|peak', 'hill|mountain|peak', '⛰️', 'nature'],
    ['海|海洋|sea|ocean|wave', 'sea|ocean|wave', '🌊', 'nature'],
    ['自然|环境|nature|environment', 'nature|environment|ecology', '🌍', 'nature'],
    ['石头|岩石|stone|rock', 'stone|rock', '🪨', 'nature'],
    ['沙漠|沙|desert|sand', 'desert|sand', '🏜️', 'nature'],
    ['彩虹|rainbow', 'rainbow', '🌈', 'nature'],
    ['狗|dog|puppy', 'dog|puppy', '🐶', 'animal'],
    ['猫|cat|kitten', 'cat|kitten', '🐱', 'animal'],
    ['鸟|鸟|bird|eagle', 'bird|eagle|sparrow', '🐦', 'animal'],
    ['马|horse', 'horse', '🐴', 'animal'],
    ['兔|rabbit', 'rabbit', '🐰', 'animal'],
    ['狮子|虎|lion|tiger', 'lion|tiger', '🦁', 'animal'],
    ['大象|elephant', 'elephant', '🐘', 'animal'],
    ['蝴蝶|butterfly', 'butterfly', '🦋', 'animal'],
    ['蜜蜂|bee|busy', 'bee|busy', '🐝', 'animal'],
    ['狐狸|fox|sly', 'fox|sly', '🦊', 'animal'],
    ['动物|兽|animal|beast', 'animal|beast|wildlife', '🐾', 'animal'],
    ['开心|快乐|高兴|happy|joy|glad', 'happy|joy|glad|cheer', '😊', 'emotion'],
    ['悲伤|难过|sad|sorrow|grief', 'sad|sorrow|grief', '😢', 'emotion'],
    ['生气|愤怒|angry|rage|fury', 'angry|rage|fury|anger', '😠', 'emotion'],
    ['害怕|恐惧|fear|afraid|scared', 'fear|afraid|scared|terror', '😨', 'emotion'],
    ['疲惫|累|tired|weary|exhaust', 'tired|weary|exhaust|fatigue', '😴', 'emotion'],
    ['担心|焦虑|worry|anxiety|nervous', 'worry|anxiety|nervous|uneasy', '😟', 'emotion'],
    ['惊讶|吃惊|surprise|amaze|shock', 'surprise|amaze|shock|astonish', '😲', 'emotion'],
    ['笑|大笑|laugh|smile', 'laugh|smile|giggle', '😄', 'emotion'],
    ['哭|流泪|cry|tear|weep', 'cry|tear|weep', '😭', 'emotion'],
    ['爱|喜欢|爱|love|like|affection', 'love|like|affection', '❤️', 'emotion'],
    ['恨|厌恶|hate|dislike|hate', 'hate|dislike|loath', '😡', 'emotion'],
    ['感谢|感激|thank|gratitude|appreciate', 'thank|gratitude|appreciate', '🙏', 'emotion'],
    ['希望|期待|hope|wish|expect', 'hope|wish|expect|anticipate', '🌟', 'emotion'],
    ['相信|信任|believe|trust|faith', 'believe|trust|faith', '💗', 'emotion'],
    ['礼貌|友善|kind|polite|gentle', 'kind|polite|gentle|gracious', '💐', 'emotion'],
    ['勇敢|brave|courage|bold', 'brave|courage|bold|daring', '🦁', 'emotion'],
    ['害羞|shy|modest', 'shy|modest|bashful', '😳', 'emotion'],
    ['沉默|安静|quiet|silent|silence', 'quiet|silent|silence', '🤫', 'emotion'],
    ['医生|医疗|doctor|physician', 'doctor|physician', '👩‍⚕️', 'health'],
    ['医院|生病|hospital|ill|sick', 'hospital|ill|sick|disease', '🩺', 'health'],
    ['药|治疗|medicine|drug|cure', 'medicine|drug|cure|treat', '💊', 'health'],
    ['健康|身体|healthy|health|body', 'healthy|health|body', '💪', 'health'],
    ['心脏|心|heart', 'heart', '💓', 'health'],
    ['眼睛|看|eye|see|look|watch', 'eye|see|look|watch|observe', '👀', 'body'],
    ['耳朵|听|ear|hear|listen', 'ear|hear|listen', '👂', 'body'],
    ['嘴|说|口|mouth|speak|talk|say', 'mouth|speak|talk|say', '🗣️', 'body'],
    ['手|拿|抓|hand|grasp|hold', 'hand|grasp|hold|reach', '🖐️', 'body'],
    ['脚|走|跑|foot|walk|run', 'foot|walk|run|step', '🏃', 'sports'],
    ['大脑|思考|记住|brain|think|mind|remember', 'brain|think|mind|remember', '🧠', 'body'],
    ['头|脸|head|face', 'head|face', '😊', 'body'],
    ['足球|soccer|football', 'soccer|football', '⚽', 'sports'],
    ['篮球|basketball', 'basketball', '🏀', 'sports'],
    ['游泳|swim', 'swim', '🏊', 'sports'],
    ['跑步|赛跑|run|race', 'run|race|jog', '🏃', 'sports'],
    ['跳|跃|jump|leap', 'jump|leap', '🦘', 'sports'],
    ['赢|胜利|win|victory|triumph', 'win|victory|triumph', '🏆', 'sports'],
    ['冠军|奖杯|奖|prize|award|champion', 'prize|award|champion|medal', '🏅', 'sports'],
    ['目标|瞄准|goal|target|aim', 'goal|target|aim', '🎯', 'sports'],
    ['挑战|挑战|challenge|struggle', 'challenge|struggle', '🧗', 'sports'],
    ['城市|都市|city|urban|town', 'city|urban|town', '🏙️', 'city'],
    ['建筑|建造|build|building|construct', 'build|building|construct', '🏗️', 'city'],
    ['道路|街|road|street|avenue', 'road|street|avenue', '🛣️', 'city'],
    ['公园|公园|park|garden', 'park|garden', '🏞️', 'nature'],
    ['工厂|factory|industry', 'factory|industry', '🏭', 'city'],
    ['银行|银行|bank', 'bank', '🏦', 'city'],
    ['购物|商店|shop|store|buy', 'shop|store|buy|purchase', '🛒', 'work'],
    ['钱|金钱|钱|money|cash|pay|cost', 'money|cash|pay|cost|price', '💰', 'work'],
    ['工作|职业|job|work|career|occupation', 'job|work|career|occupation', '💼', 'work'],
    ['办公室|office|desk', 'office', '🏢', 'work'],
    ['计划|方案|plan|strategy|schedule', 'plan|strategy|schedule', '📅', 'work'],
    ['会议|讨论|meeting|discuss|conference', 'meeting|discuss|conference', '🗣️', 'work'],
    ['文件|报告|document|report|paper', 'document|report|paper', '📄', 'work'],
    ['法律|规则|law|rule|legal|justice', 'law|rule|legal|justice', '⚖️', 'work'],
    ['禁止|阻止|forbid|ban|prohibit|stop', 'forbid|ban|prohibit|stop|prevent', '⛔', 'abstract'],
    ['允许|同意|allow|permit|agree|approve', 'allow|permit|agree|approve', '✅', 'abstract'],
    ['选择|挑选|choose|select|option|pick', 'choose|select|option|pick', '🫱', 'abstract'],
    ['改变|变化|change|alter|transform|vary', 'change|alter|transform|vary', '🔄', 'abstract'],
    ['增加|增长|increase|grow|rise|boost', 'increase|grow|rise|boost', '📈', 'abstract'],
    ['减少|下降|decrease|reduce|decline|fall', 'decrease|reduce|decline|fall|drop', '📉', 'abstract'],
    ['重要|关键|important|crucial|key|vital|essential', 'important|crucial|key|vital|essential', '⭐', 'abstract'],
    ['成功|达成|succeed|success|achieve|accomplish', 'succeed|success|achieve|accomplish', '🏆', 'abstract'],
    ['失败|fail|failure|lose', 'fail|failure|lose', '❌', 'abstract'],
    ['发现|找到|discover|find|detect', 'discover|find|detect', '🔍', 'abstract'],
    ['搜索|寻找|search|seek|look for', 'search|seek|hunt', '🔎', 'abstract'],
    ['解决|答案|solve|solution|answer|resolve', 'solve|solution|answer|resolve', '🧩', 'abstract'],
    ['原因|结果|result|consequence|cause|effect', 'result|consequence|cause|effect', '🔗', 'abstract'],
    ['比较|对比|compare|contrast', 'compare|contrast', '⚖️', 'abstract'],
    ['决定|判断|decide|decision|judge', 'decide|decision|judge', '⚖️', 'abstract'],
    ['建议|主意|suggest|advise|idea|tip', 'suggest|advise|idea|tip', '💡', 'abstract'],
    ['解释|说明|explain|clarify|describe', 'explain|clarify|describe', '📢', 'abstract'],
    ['理解|明白|understand|comprehend|realize', 'understand|comprehend|realize', '🧠', 'abstract'],
    ['记住|记忆|memorize|remember|memory', 'memorize|remember|memory', '🧠', 'abstract'],
    ['忘记|forget|oblivion', 'forget|oblivion', '🫠', 'abstract'],
    ['保护|保卫|protect|defend|guard|shelter', 'protect|defend|guard|shelter', '🛡️', 'abstract'],
    ['机会|机遇|chance|opportunity', 'chance|opportunity', '🎲', 'abstract'],
    ['时间|时刻|time|moment|when', 'time|moment|when', '⏳', 'abstract'],
    ['未来|明天|future|tomorrow', 'future|tomorrow', '🚀', 'abstract'],
    ['过去|历史|past|history|ancient', 'past|history|ancient', '🏛️', 'abstract'],
    ['世界|地球|world|earth|global', 'world|earth|global', '🌍', 'abstract'],
    ['好|美丽|漂亮|beautiful|good|nice', 'beautiful|good|nice|pretty', '🌺', 'nature'],
    ['坏|糟糕|bad|terrible|awful', 'bad|terrible|awful|poor', '😣', 'emotion'],
    ['大|巨大|big|large|huge|enormous', 'big|large|huge|enormous', '🐘', 'animal'],
    ['小|微小|small|tiny|little', 'small|tiny|little', '🐜', 'animal'],
    ['新|新的|new|fresh|novel', 'new|fresh|novel', '✨', 'abstract'],
    ['旧|老|old|ancient|aging', 'old|ancient|aging', '🕰️', 'abstract'],
    ['干净|清洁|clean|tidy|wash', 'clean|tidy|wash', '🧼', 'home'],
    ['快|迅速|fast|quick|rapid|swift', 'fast|quick|rapid|swift', '⚡', 'abstract'],
    ['慢|缓慢|slow', 'slow', '🐢', 'animal'],
    ['容易|简单|easy|simple', 'easy|simple', '👍', 'abstract'],
    ['困难|难|hard|difficult|tough', 'hard|difficult|tough', '🧗', 'sports'],
    ['忙|忙碌|busy', 'busy', '🐝', 'work'],
    ['安静|平静|calm|peaceful|quiet', 'calm|peaceful|quiet', '🕊️', 'nature'],
    ['危险|危险|danger|risk|hazard', 'danger|risk|hazard', '⚠️', 'abstract'],
    ['安全|safe|security', 'safe|security', '🛡️', 'abstract'],
    ['自由|free|freedom|liberty', 'free|freedom|liberty', '🕊️', 'abstract'],
    ['举办|聚会|party|celebrate|festival', 'party|celebrate|festival', '🎉', 'abstract'],
    ['礼物|赠送|gift|present|give', 'gift|present|give|offer', '🎁', 'abstract'],
    ['衣服|服装|clothes|dress|wear|fashion', 'clothes|dress|wear|fashion', '👕', 'fashion'],
    ['鞋|shoe|boot', 'shoe|boot', '👟', 'fashion'],
    ['帽子|hat|cap', 'hat|cap', '🎩', 'fashion'],
    ['金钱|财富|rich|wealth|fortune', 'rich|wealth|fortune', '💎', 'work'],
    ['贫困|poor|poverty', 'poor|poverty', '🥀', 'emotion'],
    ['奇怪|古怪|strange|weird|odd', 'strange|weird|odd', '👻', 'emotion'],
    ['有趣|娱乐|fun|interesting|amuse', 'fun|interesting|amuse', '🎈', 'emotion'],
    ['重要|必要|necessary|need|require', 'necessary|need|require', '❗', 'abstract'],
    ['真实|真相|true|truth|real|genuine', 'true|truth|real|genuine', '💎', 'abstract'],
    ['谎言|欺骗|lie|deceive|fake', 'lie|deceive|fake', '🎭', 'emotion'],
    ['神秘|魔法|magic|mystery|secret', 'magic|mystery|secret', '🔮', 'abstract'],
    ['等待|等候|wait|await', 'wait|await', '⏳', 'abstract'],
    ['开始|启动|start|begin|commence', 'start|begin|commence', '▶️', 'abstract'],
    ['停止|结束|stop|end|cease|finish', 'stop|end|cease|finish', '🛑', 'abstract'],
    ['继续|持续|continue|persist|last', 'continue|persist|last', '➡️', 'abstract'],
    ['重复|循环|repeat|again|cycle', 'repeat|again|cycle', '🔁', 'abstract'],
    ['打开|开|open|turn on', 'open|unlock', '🔓', 'home'],
    ['关闭|关|close|shut', 'close|shut|lock', '🔒', 'home'],
    ['推|拉|移动|move|push|pull', 'move|push|pull', '🚚', 'abstract'],
    ['携带|带来|bring|take|carry', 'bring|take|carry', '📦', 'abstract'],
    ['发送|寄|send|deliver|post', 'send|deliver|post|mail', '📨', 'abstract'],
    ['收到|接收|receive|get', 'receive|get', '📩', 'abstract'],
    ['说话|告诉|tell|say|speak|conversation', 'tell|say|speak|conversation', '💬', 'abstract'],
    ['问题|提问|question|ask|problem', 'question|ask|problem', '❓', 'abstract'],
    ['答案|回答|answer|reply|response', 'answer|reply|response', '💬', 'abstract'],
    ['数字|数量|number|count|quantity', 'number|count|quantity', '🔢', 'school'],
    ['百分之|比例|percent|ratio|proportion', 'percent|ratio|proportion', '📊', 'school'],
    ['图表|统计|chart|graph|statistics', 'chart|graph|statistics', '📊', 'work'],
    ['错误|错|wrong|mistake|error', 'wrong|mistake|error', '❌', 'school'],
    ['正确|对|right|correct|true', 'right|correct|accurate', '✔️', 'school'],
    ['生活|生命|life|live', 'life|live', '🌿', 'nature'],
    ['死亡|死|die|death', 'die|death', '🕯️', 'emotion'],
    ['宇宙|星空|space|universe|star', 'space|universe|star', '🌌', 'abstract'],
    ['历史|古老|history|ancient', 'history|ancient', '🏛️', 'abstract'],
    ['文化|传统|culture|tradition', 'culture|tradition', '🏮', 'abstract']
  ];

  // 用于手工修正图片的表情面板
  const EMOJI_PALETTE = [
    { group: '食物', items: ['🍎', '🍌', '🍞', '🥛', '☕', '🍚', '🥚', '🍰', '🍕', '🥩', '🍔', '🥗', '🍽️', '😋', '🍯', '🌶️'] },
    { group: '自然', items: ['☀️', '🌙', '🌧️', '☁️', '❄️', '🔥', '🌳', '🌸', '🌱', '⛰️', '🌊', '🌈', '🌍', '🌿', '🍃', '💧'] },
    { group: '动物', items: ['🐶', '🐱', '🐦', '🐟', '🐴', '🐰', '🦁', '🐘', '🦋', '🐝', '🦊', '🐢', '🐑', '🦅', '🦈', '🐜'] },
    { group: '人物', items: ['👩‍🏫', '🧑‍🎓', '👨‍👩‍👧', '👶', '🤝', '👩‍⚕️', '🧍', '💃', '🏃', '🕊️', '👥', '🙇', '👋', '🤗', '🧘', '😎'] },
    { group: '出行', items: ['🚗', '🚌', '🚆', '✈️', '⛵', '🚲', '🚶', '🧳', '🗺️', '🛣️', '🚉', '🏙️', '🏠', '🏫', '🏭', '🏛️'] },
    { group: '学习', items: ['📖', '📚', '✍️', '🖊️', '✏️', '📝', '📄', '📋', '🔬', '🧪', '🔤', '🎓', '🧮', '📐', '📌', '📎'] },
    { group: '情绪', items: ['😊', '😄', '😂', '😢', '😭', '😠', '😡', '😨', '😰', '😟', '😴', '😲', '🤔', '😳', '🤫', '❤️'] },
    { group: '抽象', items: ['🏆', '🏅', '⭐', '💡', '🔑', '🎯', '🧩', '⚖️', '🛡️', '⚡', '🔄', '📈', '📉', '⏳', '🔍', '✨'] },
    { group: '物品', items: ['📱', '💻', '📷', '⏰', '🔑', '🚪', '🪟', '🛏️', '🪑', '💰', '💼', '🎁', '🎵', '🎨', '👕', '👟'] }
  ];

  function normalize(str) {
    return String(str || '').toLowerCase().trim();
  }

  function mapWord(en, zh, explicitEmoji) {
    const enText = normalize(en);
    const zhText = String(zh || '').trim();
    const zhFirst = zhText.split(/[；;,，、/]/)[0].trim();
    let best = null;
    let bestScore = 0;

    for (let i = 0; i < CONCEPTS.length; i += 1) {
      const row = CONCEPTS[i];
      const zhKeys = row[0].split('|');
      const enKeys = row[1].split('|');
      let score = 0;

      if (enText && enKeys.some(function (k) { return normalize(k) === enText; })) score += 100;
      if (zhText && zhKeys.some(function (k) { return normalize(k) === zhText; })) score += 100;
      if (zhFirst && zhKeys.some(function (k) { return normalize(k) === zhFirst; })) score += 70;

      if (!score) {
        zhKeys.forEach(function (k) {
          const key = normalize(k);
          if (key.length >= 2 && zhText && zhText.indexOf(key) !== -1) {
            score += 30 + Math.min(key.length, 8);
          }
        });
        enKeys.forEach(function (k) {
          const key = normalize(k);
          if (key.length >= 3 && enText && enText.indexOf(key) !== -1) {
            score += 25 + Math.min(key.length, 8);
          }
        });
      }

      if (score > bestScore) {
        bestScore = score;
        best = row;
      }
    }

    if (best) {
      return {
        emoji: explicitEmoji || best[2],
        scene: best[3],
        matched: bestScore >= 70
      };
    }

    // 兜底：根据词性线索给出中性但稳定的视觉
    const hash = Id.hashString(enText + '|' + zhText);
    const fallbackEmoji = /的$|adj\./.test(zhText) ? '✨' : (/v\.|使|做|进行/.test(zhText) ? '⚙️' : '📖');
    return {
      emoji: explicitEmoji || fallbackEmoji,
      scene: 'abstract',
      matched: false,
      hash: hash
    };
  }

  return { CONCEPTS, EMOJI_PALETTE, mapWord };
});
