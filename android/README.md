# LinguaDesk Android（0.1.1 独立预览）

本工程只在开发分支；不改动 GitHub Pages 网站或用户 Google Drive 数据。应用包名 **com.linguadesk.preview**，与网页版/PWA 存储隔离。

## 构建和运行

- Android Studio 打开仓库下的 `android/`，JDK 17、Android SDK 35、Gradle 8.10.2、Python 3、Node（测试）。
- 若 IDE 未识别 Gradle，可配置本机 Gradle 8.10.2 或使用 `gradle -p android wrapper --gradle-version 8.10.2` 生成 wrapper。
- `gradle -p android :app:assembleDebug :app:testDebugUnitTest :app:lintDebug`。生成 APK 位于 `android/app/build/outputs/apk/debug/app-debug.apk`。
- GitHub Actions 的 Android preview 工作流仅在独立开发分支构建，不部署网页。

构建时 `tools/prepare_web.py` 复制仓库当前课程引擎、九套主题、壁纸、原创环境音乐及 CSS/JS 资产到生成目录，通过严格锚点只修改 Android 副本。原生 WebView 使用本地 HTTPS 资产，禁用网页 Service Worker；打开应用无需在线访问 GitHub Pages。课程正文仍由用户授权拉取或兼容 JSON 导入，不内置私有档案。新课程不需要重打 APK；网页引擎/壁纸/主题代码更新需重新构建预览 APK。外部图片加载、WebView 语音及第三方 Piper 运行库的离线/兼容性需设备验收（预览 CSP 不允许外部脚本）。

## 0.1.1 外观更新

- Android 启动器图标使用已选的第 5 款「知识星河」原图，按五种屏幕密度输出 PNG。
- 极光薄雾仅日间使用用户提供的原始 864 × 1536 WebP（不重编码）；固定于视口，宽屏保留完整画幅并使用原有渐变。夜间与其他主题不变。
- 保留包名及数据结构。GitHub-hosted CI 重新生成的临时 debug 签名可能与先前安装包不同；如覆盖安装提示签名不匹配，请先备份并保留旧 App，不要卸载。后续正式测试应使用固定签名。

## Google Drive：首版只读保护

Google Play services AuthorizationClient 请求 `drive.readonly`，不使用嵌入式 Web OAuth，不在网页、日志、磁盘存储令牌。Android OAuth 客户端需在现有 Google Cloud 项目注册包名和实际签名证书 SHA-1，启用 Drive API 并配置测试用户。调试签名指纹以 `gradle -p android :app:signingReport` 为准；CI 临时 debug 签名不应当作长期身份。未配置时可先使用原有 JSON 备份恢复。

读取固定的旧主档和科目发布/历史分片，沿用已有学习记录结构和冲突检查。NativeDrive 仅允许 GET，限制到既有档案目录查询以及固定/发现的档案 ID；预览端禁止云端写入及新建文件。本机学习、测验、复习进度继续保存在 IndexedDB，导出完整兼容 JSON 走系统文件选择器，可用于后续迁移。测试期不要同时把 Android 预览备份覆盖到生产网页版；先人工核对。正式双向同步须在独立测试 Drive 档案测试并获得许可后再开启。

## 桌面小组件和原生行为

- 今日学习进度 4×2、今日课程清单 4×4。读取应用首页“今天建议”的罗语及当前轮换语言；首次读取时冻结当日课程 ID，完成后不会替换分母；次日重建；无课程时提示同步/导入。只存 ID/语言/标题/完成标志/主题，不传输答案、令牌或正文。
- 学习、同步、恢复及主题切换后刷新本机小组件；点击课程直达对应 ID，未同步时引导课程库。小组件由 Android 定期刷新并显示过日失效状态；不后台拉取 Drive。
- 原生 WindowInsetsController 隐藏系统栏，切回前台和窗口重新获得焦点时恢复全屏。系统顶部、底部边缘手势仍由 Android 保留，临时系统栏允许自动消失；不拦截系统任务切换。
- Android 返回键优先关闭弹窗、退出应用内沉浸、返回课程库/首页；首页返回将应用退到后台。
- 文件备份使用 Storage Access Framework；无广泛存储权限。当前预览单文件导出 24MB、Drive GET 32MB 上限。

## 验收清单（必须在真机/测试账号执行，未验证前不发布正式版）

1. 安装预览包且保留原 PWA；断网启动，检查九套主题、两种阅读布局、音乐及课程 HTML。
2. 从已导出的兼容 JSON 恢复，验证课程 ID、已完成、答案、复习卡数及文字；记录备份 SHA-256。
3. 用测试 Google 账号及已注册 Android OAuth 客户端拉取档案；原用户主档只允许读，不写。拒绝/撤销授权、断网、文件冲突时数据保留。
4. 三星 Android 16：返回、背景/前台、最近任务、键盘、方向变化和上下边缘滑动。
5. 长按桌面添加两个小组件；完成建议课程、刷新、跨日、点击具体课程；无数据时不展示虚构进度。
6. 导出 JSON 后重新导入预览包，验证完整性；原有 PWA 不受影响。


## 1.0.0 RC1 — 正式版候选（独立分支，未发布）

- 正式 release 包名 `com.linguadesk`，debug 保持 `com.linguadesk.preview`。Android 不允许普通 debug 签名直接覆盖固定签名应用；首版正式包并存安装，先在旧包导出兼容 JSON，导入新包并逐项核对，旧包保留直到验收。
- Android WebView 音乐默认开，手动关闭持久保存，后台暂停，回到前台恢复；只变更 Android 生成副本。
- 两个小组件改为九主题配色、主题图标、玻璃渐变、进度环及紧凑课程卡；本地原始壁纸（极光日景、水岸夜景）存在时使用缩略底纹，其余使用主题色，无后台远程图片请求。
- **测试双向同步**默认关闭。用户显式授权 `drive.appdata` 后，只在 Drive 隐藏的应用数据区创建带内容指纹的不可变学习进度快照（完成时间、答题、复习卡），回读校验，跨设备按最新时间合并。正式主档仍由 NativeDrive 只读，课程发布分片保持现有只读入口。测试同步不上传课程正文，不删除历史快照。完成状态为单调合并；删除/反向撤销不支持跨设备传播，等验收后再设计墓碑语义。每约 30 分钟 WorkManager 联网尝试；失去授权暂停，需在前台续连。后台主要同步测试进度，课程更新仍由现有前台只读流程处理。
- 原生通知默认关闭：数据与同步 → Google Drive → 每日学习提醒，选时间并允许系统通知。15 分钟周期检查、时间窗口 3 小时，只提醒一次，不使用精确闹钟，不保证准点。当天清单为空或过日时仅提示查看课程。
- 所有写入仅为用户明确开启的独立 appData 测试快照，本地学习数据和生产 Drive 文件不应被替换或删除。实际跨设备、错误账号、授权撤销、断网重连、WorkManager/通知、签名与小组件必须在三星真机及隔离测试账号验收。

### 固定签名（仓库所有者一次性操作）

1. 在自己的电脑生成 PKCS12 永久密钥，保存到仓库之外。不要在对话、代码/commit、截图、日志中分享密钥或密码。使用 JDK 17 `keytool`，按提示输入自设强密码并将该密码保存在密码管理器：
   ```powershell
   keytool -genkeypair -keystore linguadesk-release.p12 -storetype PKCS12 -alias linguadesk -keyalg RSA -keysize 3072 -validity 10000 -dname "CN=LinguaDesk"
   keytool -list -v -keystore linguadesk-release.p12 -alias linguadesk
   ```
   请至少保留两份加密离线备份；不要再生新钥匙用于更新。
2. 在 GitHub Settings → Secrets and variables → Actions 中添加 repository secrets：
   - `LINGUADESK_KEYSTORE_B64`：上述 p12 的 Base64（PowerShell：`[Convert]::ToBase64String([IO.File]::ReadAllBytes((Resolve-Path .\linguadesk-release.p12))) | Set-Clipboard`；只粘贴到 Secret，完成后清空剪贴板）。
   - `LINGUADESK_KEYSTORE_PASSWORD`：PKCS12 密码。
   - Variables → `LINGUADESK_SIGNER_SHA256`：keytool 输出公开 SHA-256 证书指纹（可含冒号；不是密码）。
3. GitHub Actions 在 RC 分支 push 时签名、lint、apksigner 校验、比对证书 SHA-256，只有匹配才上传 release candidate APK 和 APK SHA-256。没有指纹变量时只构建 debug 测试包，不发布正式产物。
4. 在原 Google Cloud 项目增加 Android OAuth 客户端（包名 `com.linguadesk`，SHA-1 为上述 **永久证书**指纹）。保留网页版和预览 OAuth，增加 `https://www.googleapis.com/auth/drive.appdata` 测试授权范围。
5. 正式签名 RC APK 需要真机验收和明确批准才作为稳定版分发，不部署网页、不修改生产云同步。后续每版递增 versionCode，持续使用同一 p12 和固定证书指纹。

## RC2：独立壁纸热更新

- 发布源为本仓库的 `wallpapers-live` 分支，根目录 `manifest.json` 记录 schema=1、images 中的 theme/mode 键及 sha256/bytes。原图存 `images/<sha256>.webp`。仅修改该分支就能换壁纸，不触发 APK 构建；新版本按当前主题读取。
- 支持九套主题、日间/夜间各自更新；只下载当前场景。启动、切回前台、切换主题、联网恢复或前台每 5 分钟检查，原生每场景限频一分钟。失败保持最后一张本地有效图，未下载时使用 APK 背景；本机课程、Google OAuth 和进度存储完全隔离。
- 固定 HTTPS 公共 GitHub 原图源，只允许 6 MiB 以内 WebP，验证长度、SHA-256、4096px/1600 万像素上限及可解码性，原子保存到应用私有目录。禁止重定向及远程代码，CSP 不放宽；只接受已知主题/模式及哈希。Aero Coast 日间新增用户原图作为内置离线兜底。
- 发布新图：计算原始 WebP 的 SHA-256 和字节数，在同一提交添加哈希文件并更新该键的清单；其他键不变。不得改写已有哈希文件；无效/缺失条目不会删除缓存。回退使用旧哈希即可。

## RC3：统一应用品牌与独立夜间动效

- Android 应用页头、侧栏和 favicon 直接复制最高密度启动器 PNG；不再展示旧版 SVG，不修改线上网页版。
- Aero Coast 夜间原图已由独立壁纸清单发布，并随 APK 内置作为断网兜底。Aero Coast 夜间使用蓝紫荧光浪花和星砂，Frutiger Oasis 夜间使用细小翡翠流萤和水岸光点。均跳过旧版环形粒子，白天和其他主题、音乐、课程及进度不变。维持现有帧率限制、减少动态效果选项以及后台停绘。

## RC4：精准夜间波纹修复

- 保留 Aero Coast、Frutiger Oasis 夜间原有粒子动画（包括水面短波纹、气泡高光、漂移云雾等），只跳过七个扁平闭合椭圆轮廓。RC3 夜间流萤、星砂以更稀疏柔和的辅助层叠加，不替代旧粒子。
- 白天以及其余七套主题动效、壁纸原始文件、远程壁纸清单、主题音乐、学习数据和签名机制均不改动。

## RC5：全景玻璃与晶莹海岸

- 九套主题日夜模式统一单层固定原图，任何屏幕比例均以 cover 连续展示，不再向左渐隐为纸色，也不为侧栏或欢迎卡重复裁剪壁纸。侧栏为透明主题色玻璃，保留白字阴影和细边；展示卡片使用更低的色料不透明度，保留磨砂模糊、饱和及边缘高光。长文本学习面板和弹窗略提高底色浓度。保留减少透明度的无障碍回退。
- Aero Coast 日间晶莹海风泡、细碎日光棱晶，夜间月蓝紫色晶泡与荧光星砂，以及极偶尔的微光星尘飘过；日夜均不绘制旧漂浮短线、波纹或闭合椭圆。其他主题原有动效和音乐保持不变。壁纸服务器及图片原文件、课程、同步、签名和原生包名均不变。

## RC6：跟手导航抽屉与沉浸翻页

- 手机保留小图标栏和覆盖式展开面板，宽屏保留并列布局；从侧栏内部水平拖动，实时跟随手指。手势距离和速度决定吸附或回弹，点击按钮仍可开合；竖滑、课程翻页、沉浸模式、弹窗不争抢。保留原生 Android 边缘返回手势。
- 横向阅读预排版相邻页，邻页不可交互、不可聚焦，预解码其已有图片。不复制课程 DOM 或答题 ID；跟手露出相邻页，柔和折页边缘与缓动吸附。松手未达阈值或手势取消返回原页，不写入目标进度；上一页、下一页及页码也有平滑切换。竖向阅读、进度键、主题音乐和数据同步不变。

### RC7 — 阅读手势优先级
- 修复触摸从正文子元素转交给阅读容器时，子元素冒泡的 lostpointercapture 被误判为整次翻页取消的问题。
- 横向阅读根据触摸起点锁定手势所有者：可横向滚动的公式、表格和 IPA 区域优先；到达滚动边界也不会将同一手势转为翻页。普通正文保持跟手翻页，纵向手势仍交给页面滚动。
- 新增 Chrome DevTools 真实触屏输入回归，覆盖正文子元素捕获转移、数学公式双向滚动和边界、前后翻页。侧栏、课程和同步逻辑保持不变。

## RC10 · Android system text-to-speech
The Android-only overlay routes course playback to Android TextToSpeech through the trusted native bridge. The seven supported locales are matched by language; rate, pitch, cancellation, and completion retain the existing controls. Install the required voice data through the voice settings dialog if the chosen engine lacks a language. Offline voice data is preferred when available. No microphone access or app-managed cloud TTS service is added. Web production and Drive progress are unchanged. Device voice availability and audible output still require real-device testing.

## RC11 · Local neural TTS and Oasis night
Piper Mihai now uses the official Sherpa-ONNX 1.12.39 Android AAR, pinned by the
release asset SHA-256. Run `python3 android/tools/prepare_neural_voice.py`
before a local Gradle build; CI additionally validates and synthesizes two
Romanian phrases from the exact downloadable model package using the matching
Linux Python runtime. No generated audio file is saved. The voice settings
dialog offers explicit install/remove (67.2 MB compressed; the former browser
download is not the native package). Model data stays in the app-private
no-backup directory. The native session is reused, warms on opening a Romanian
lesson when Piper is selected, and unloads after 120 seconds idle or memory
pressure. The user chooses Piper explicitly; system TTS and bundled fallback
remain available. PCM is transient; speed is passed to the native model.
Mihai is the sole enabled allowlisted model; future models need their own
configuration, license review, digest and pronunciation/inference checks.
See `android/third-party` for upstream sources and licenses. This is a private
personal preview using the pre-2.x phonemizer integration; public distribution
requires separate license review.

Frutiger Oasis night mode uses six reusable 128px procedural Canvas sprites
(jade, cyan, ivory), bounded softly drifting pearls and fireflies, and lake
glints. The Android overlay short-circuits the legacy Oasis nighttime
particle pass; Aero Coast, Oasis daytime and web production are unchanged.
The sprite cache is graphical RAM only, not speech audio storage.

### RC12: ambient effects and offline wallpaper quality
All nine themes and both modes have local full-resolution backgrounds. Twelve
new original generated scenic assets retain the established palettes; the two
existing managed forest originals are copied byte-for-byte. Four other
original classic assets are retained. The lunar daytime scene depicts a black
airless sky and bright sunlit regolith, not an atmospheric blue sky.
Aero Coast day/night and Oasis night are preserved; fifteen other ambient
routes now render palette-specific reusable sprites, not the legacy particle
primitives. Reduced motion, visibility and diagnostics still stop animation;
the existing 30fps draw cap is retained. No learning data or web production
source changes. Android wallpaper policy rejects sub-HD remote overrides.

### RC13: real Android system night mode
The native Activity deliberately retains its original light shell for system
controls; following the OS reads Configuration.uiMode & UI_MODE_NIGHT_MASK
rather than the WebView media query. The trusted document-start bootstrap,
configuration change, page-finished, ready, resume and focus paths deliver
only light/dark to the Android-generated theme controller. The manifest
handles uiMode changes without recreating or reloading the reading view.
Manual light/dark and the stored system preference remain separate. Older
WebViews fall back to media until native delivery. RC12 imagery, ambience,
native speech, data stores and cloud publication are unchanged.

### RC14 — 主题渐变玻璃桌面组件
- 进度组件目标 3×2 格，允许缩到约 1×1；课程组件目标 3×3 格，允许缩到约 2×1（具体由启动器桌面网格决定）；适配横/竖向任意合法格数。API 31+ 使用精确尺寸，旧启动器按方向尺寸回退。尺寸变化异步重绘。
- 两者统一用当前主题/模式的本地已校验壁纸或 18 张离线原图；照片等比裁切，圆角由独立原生 drawable / outline 保持，不随照片拉伸。上部清晰，中下部多级柔化及透明度递降，下部以半透明主题色露出桌面。普通 RemoteViews 无法真实模糊 Launcher 后方壁纸，故不读取或截图系统壁纸。
- 小尺寸换成紧凑信息，大尺寸按可用高度显示最多八节课程；超出时提供剩余数量与查看全部入口。保留课程跳转、现有存档及同步，适配原签名覆盖安装。

### RC15 — 日语离线神经语音与读音校正
- 日语可独立下载 Supertonic 3 INT8（约 129 MB），安装后自动模式优先使用；仍能在设置中明确选 Android 系统语音。原 Mihai 安装路径、朗读和设置不变。
- 日语播放前对确定词义的短语做读音校正（如一理ある → いちりある），不改课程中的汉字或学习数据。
- 两个模型独立状态、明确下载与可删除；SHA-256 及大小验证，离线合成，无音频持久化。升级 Sherpa v1.13.5，CI 实测两种真实模型合成、JS 路由和既有回归。
- 音频非空检测不能证明自然度、声调或所有汉字读音正确，须真机试听确认。

### RC16 — 日语神经音色选择
- Supertonic 3 同一模型现支持 10 个预置音色（M1–M5、F1–F5），默认男声 M1。
- “语音设置 → 日语 → 音色”可独立保存并试听，切回系统语音不覆盖神经音色偏好。
- 模型数据包和原有安装目录不变，不需要再下载；罗马尼亚语仍使用原有模型。
- 说话人编号与上游按文件名排序的 voice.bin 导出顺序一致。CI 验证全部十个预置说话人；基频仅用作低音筛选，不代表自然度或成熟度。

### RC17 — 日语读音与连续播放
- 保留 RC16 Supertonic 3 INT8 的原模型、10 个原说话人 ID 和既有语音设置；模型无需重新下载。
- 日语神经语音采用 Kuromoji IPADIC 离线形态分析，将有词典读音的汉字词转换为假名，已知异常词优先纠音；不改课程显示内容，未识别词保留原文。词典异常时使用明确词汇纠音，不能保证所有多音字、专名和音高重音。
- 日语合成使用模型默认的 5 步推理、本机 2–4 个工作线程；播放线程与单一 JNI 合成线程分离，预合成后续句子，使用单一 AudioTrack 连续输出。短文本 PCM 缓存上限 12 MiB，按音色、读音和速度区分，仅存在进程内存；日语模型热保留 8 分钟，内存压力时释放。
- 实际首音、后续句间停顿和听感必须由 Android 真机验证；罗马尼亚语 Mihai 保持原路线。

### RC18 — VOICEVOX 日语专用离线语音
- 新增 VOICEVOX Core 0.16.3 / VVM 0.16.4，官方音色：青山龍星（普通、熱血、不機嫌、喜び、しっとり、かなしみ、囁き），麒ヶ島宗麟（普通）。旧 Supertonic 仍可手动选择，不再自动优先；原 RC17 显式 Supertonic 设置迁移至 VOICEVOX，原音色 ID 留存。
- 语音设置内确认条款后从官方 GitHub 下载 12.vvm、15.vvm 和 Open JTalk 字典（合计约 148 MB）；模型权重不随 APK 分发。VVM 及 Java runtime 以官方 SHA256 校验，字典哈希由固定版本发行包的构建校验产生并写入 APK。两位角色署名及完整条款随 APK，青山龍星仅针对个人用户；公司参与使用需另行取得原权利方确认。
- 由 Open JTalk 做语境文字分析、语法助词以及音调处理；仅保留已经确认的特殊词汇覆写，不全量转换成假名。单一合成线程、并行下一句合成与连续 PCM 输出、12 MiB 内存缓存及 8 分钟模型热保留。
- 本地构建前执行 `python3 android/tools/prepare_neural_voice.py` 和 `python3 android/tools/prepare_voicevox.py`，CI 使用 `--model-smoke` 实测八个音色及助词读音。Android 端 VOICEVOX 支持 ARM64/x86_64；真机性能与声学听感需实际验收。

### RC20 — 竖向阅读移除外层玻璃底
- 将自定义玻璃的 `.ldr-pages` 表面限制于横向翻页，竖向容器/内容页保持透明，独立圆角卡片及工具栏继续继承用户的玻璃设定。
- 扩展 Chromium 回归，检查模式切换、不同宽度、减少透明度无障碍模式以及 18 套日夜主题；不改变课程、阅读存档、语音或同步逻辑。
