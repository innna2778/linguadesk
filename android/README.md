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
