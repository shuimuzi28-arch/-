# 闪记词 · 一图一词 3 秒速记

纯本地、免登录的手机端英语速记 PWA。所有词库、图片、学习进度与文章均保存在浏览器 `localStorage`，无后端、无网络依赖；直接打开 `index.html` 即可使用，也可添加到手机主屏幕像 App 一样离线运行。

当前版本：**v1.5.1**（离线缓存 `flashword-v11`；支持手机 PWA 安装与 Android APK 安装包）

---

## 核心功能

- **内置词库 5000 词**：5 套词库按难度梯度分配，每词含中文释义、词性、语义一致的 emoji 与场景配色；词义图由 Canvas 确定性生成，图中不含文字，同词同图。

  | 词库 | 词量 |
  | --- | --- |
  | 日常高频词 | 500 |
  | 中考核心词 | 700 |
  | 高考核心词 | 900 |
  | 大学四级高频 | 1300 |
  | 六级 · 考研进阶 | 1600 |
  | **合计** | **5000** |

- **导入词库**：支持 CSV / TXT / JSON 与粘贴「单词 中文」，自动逐行解析并匹配词义插画。
- **5 种速记模式**：全显速记、英图联想、纯英回想、看英选图、看图选英；3 秒倒计时、左滑下一词；答错与超时词自动进入「修改词库」去重重学，词条可编辑、删除、换图。
- **人物形象与主题**：默认「柔光公主」，54 张透明底姿势包按「姿势 + 表情 + 身高」语义选配，以 guide / interact / act / pure 四套零重叠模板与词义物件同框；设置页可切换人物形象与 A/B/E/H/J/K 六套主题，提示文案可隐藏。
- **速记文章独立页**：首页「速记文章」按钮进入独立页面，内置《安静的花园 / The Quiet Garden》30 词范文（打开即可读）；分组可新建、删除，每组可单独增删单词，支持按进度自动加载分组；每组 5 种模式全部完成后生成中英对照短文，可切换「中英对照 / 仅英文 / 仅中文」并复制。

---

## 内置词库本地数据升级合并逻辑（v1.5.0 / v1.5.1）

### 背景

5000 词词表来自开源考试词表（`KyleBing/english-vocabulary`），清洗首义与词性、全库去重后生成 `src/data/vocab-extra.js`，由 `src/data/builtin-lists.js` 合并进 5 套内置词库。

但已使用过旧版的用户在 `localStorage` 中保存着旧的内置词库快照（旧版合计 1512 词，如 71 / 78 / 88 / 354 / 921）。原有 `Storage.ensureInitialized()` 只补齐「缺失的词库 id」，不会更新已存在的内置词库，导致升级后页面仍显示旧词数。

### 触发机制

- `src/config.js` 定义 `builtinVocabVersion: 3`（v1.5.0 为 `2`），作为内置词表的数据版本号（与 App 展示版本 `version` 分离）；v1.5.1 升到 `3` 用于把扩充词表的语义配图重新映射后自动刷新到已安装用户的本地词库。
- `Storage.normalize()` 将旧数据的 `builtinVocabVersion` 默认补为 `0`。
- 启动时 `App.init()` 调用 `Storage.ensureInitialized(BuiltinLists.getBuiltinLibraries())`：当 `state.builtinVocabVersion < Config.builtinVocabVersion` 时，对每个已存在的内置词库执行 `mergeBuiltinLibrary(oldLib, freshLib)`，随后把 `state.builtinVocabVersion` 更新为当前版本并写回本地存储。
- 升级只执行一次；重复启动不会重复合并。

### 合并策略（`src/utils/storage.js`）

以**新版内置词表为基底**，按 `Id.normalizeWord(en)`（去空格、转小写）对齐旧词：

1. **新增词**：新版词表中的所有词全部进入合并结果，这是 5000 词生效的来源。
2. **用户手工改写**：`LibraryService.updateWord()` 会给被编辑的词条打上 `userEdited: true`（若修改过 emoji 再打 `emojiEdited: true`）；合并时保留用户改过的中文释义、音标、词性、手选 emoji 与自定义图片，其余字段取自新版。
3. **用户新增词条**：旧库中不在新版词表内、且带 `userEdited / customImage / userAdded` 标记的词条追加到库末尾。
4. **用户删除的旧内置词**：不回填（避免把用户主动删掉的旧词重新塞回来）。
5. **库名与用户数据**：保留用户改过的内置库名称；自定义导入词库、学习进度（`stats`）、错词本（`mistakes`）、自定义分组（`customGroups`）、分组进度与文章（`groupProgress`）以及全部设置均不受影响。

### 缓存联动与兜底

- `sw.js` 使用 cache-first 策略，缓存名随脚本变更升级（`flashword-v11`），激活时清理旧缓存并 `clients.claim()`，确保旧版 `storage.js` 不会被离线缓存继续命中。
- 若需要无条件重置内置词库，可在「设置 → 恢复内置词库」操作：直接以最新 5000 词替换 5 套内置库，自定义词库与修改词库不受影响。

### 回归测试

- `tests/core.test.mjs`：模拟旧版 1512 词 + 用户编辑 + 自定义图片 + 改名 + 自定义分组 + 导入库的 `localStorage` 数据，验证升级后合计 5000 词、用户数据完整保留、重复启动幂等。
- `tests/browser-smoke.test.mjs`：按 `index.html` 顺序重新执行全部前端脚本，验证浏览器全局依赖表完整（含 `Id`），旧数据刷新后自动合并为 `500 / 700 / 900 / 1300 / 1600`。

---

## 目录结构

```
index.html                   # PWA 入口（按顺序加载全部脚本）
manifest.webmanifest         # PWA 清单
sw.js                        # 离线缓存（cache-first，版本 flashword-v11）
src/
  config.js                  # 全局配置、主题、人物形象、builtinVocabVersion
  data/
    builtin-lists.js         # 5 套内置词库合并与去重
    vocab-extra.js           # 扩充词表 3510 条（开源词表清洗）
    semantic-map.js          # 英汉语义 → emoji / 场景映射
    pose-catalog.js          # 54 张姿势与四套零重叠构图模板
  services/
    article-service.js       # 分组、进度、文章生成与本地升级合并
    image-service.js         # 词义图 + 人物层合成
    library-service.js       # 词库解析、词条编辑（userEdited 标记）
    study-service.js         # 速记会话、5 模式队列
  ui/                        # 视图与组件（home / libraries / study-articles / articles / settings 等）
  utils/storage.js           # 本地状态持久化与内置词库升级合并
android/
  AndroidManifest.xml        # APK 清单（包名 com.flashword.app，minSdk 24 / targetSdk 34）
  java/com/flashword/app/MainActivity.java  # WebView 壳 + 127.0.0.1 本地静态资源服务
  res/                       # 应用名称、主题与启动图标
  build-apk.py               # 从项目根目录同步静态站点并编译签名 APK
tests/
  core.test.mjs              # 核心逻辑单测
  browser-smoke.test.mjs     # file:// 脚本加载与 DOM 冒烟测试
```

设计评审用页面（`theme-preview.html`、`character-*.html`、`pose-sample-review.html`）与 `assets/character/` 下未被引用的原始大图不纳入版本控制；App 运行所需素材为 `assets/character/corner-480.png`、`assets/character/preview.png` 与 `assets/character/poses-soft/`（54 张 WebP）。

---

## 运行与验证

```bash
# 直接用浏览器打开 index.html，或启动任意静态服务器
python -m http.server 8080

# 运行全部测试（Node.js 18+）
node --test tests/*.test.mjs
```

## Android APK 打包

`android/` 是一个原生 WebView 壳工程，把整个静态站点（含 5000 词词库与 54 张 WebP 姿势图）内嵌进 APK 的 `assets/public/`。启动时在应用内开启 `127.0.0.1:18443` 本地静态服务供 WebView 加载，因此：

- 完全离线，不依赖任何在线链接或分享码；
- `localStorage` 的 origin 稳定（固定端口），学习进度不会因为重启丢失；
- Service Worker、Canvas 词义图、人物层图片均按正常 HTTP 语义工作；
- 仅申请 `INTERNET` 权限，且只用于本机回环地址，不上传任何数据。

构建依赖 JDK 17、Android SDK `platforms;android-34` 与 `build-tools;34.0.0`（无需 Android Studio / Gradle）：

```bash
python android/build-apk.py \
  --sdk <Android SDK 目录> \
  --jdk <JDK 17 目录> \
  --keystore <签名 keystore 路径> \
  --out FlashWord-v1.5.1.apk
```

签名 keystore 保存在本地 `android/flashword.keystore`（已加入 `.gitignore`，不会上传至仓库），**请妥善备份**：后续版本必须使用同一 keystore 签名，才能覆盖安装升级而不丢学习数据。APK 使用 v2/v3 签名方案，`minSdkVersion 24`（Android 7.0+）。

## 版本记录

- **v1.0.0**：初始版本（内置词库、导入、词义图、3 秒倒计时、5 模式、错词重学）。
- **v1.1.0**：柔光公主 54 张姿势包与零重叠构图。
- **v1.2.0**：A/B/E/H/J/K 六套主题与人物形象选择。
- **v1.3.0**：100 词分组速记与中英对照文章生成。
- **v1.4.0**：首页合并入口、内置 30 词范文、按进度加载分组。
- **v1.5.0**：「速记文章」独立页、分组新建/删除与逐组选词、内置词库扩至 5000 词、旧本地数据自动升级合并。
- **v1.5.1**：大幅扩充语义映射（1154 条概念规则 + 分级单字特征识别），重算扩充词表配图，修复「牛/民族/克/粗糙的/外面的」等词落入默认书本/星星兜底的问题；本地词库随 `builtinVocabVersion: 3` 自动刷新，保留用户手选配图与编辑。
