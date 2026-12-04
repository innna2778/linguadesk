# LinguaDesk v1.2 · ChatGPT 归档升级说明（2026-11-29）

**本版本新规则：已停用 Apps Script 的 OpenAI API 生成功能，不再需要额外购买 API 额度。** 原来的 `publishDailyLessons` 已成为安全兼容入口（不生成课程）。由 ChatGPT 已存在的两项每日微课任务尝试写入 Google Drive：第一次实际任务运行之前，不保证自动写入成功；写入失败须返回课程 JSON 作为后备。新升级的操作详见 `optional-daily-publisher/README.md`。

**2026-11-29 第12课已写入原有 Google Drive**：独立 ID `ro-chat-12`，不覆盖内置简写版本 `ro-12`；App 将优先显示完整聊天课程版本，含三道互动题。云端原档已在同文件夹备份。

**注意下方原 v1.1 文档中关于 Apps Script 调用 API 的段落已被 v1.2 更新说明取代**，不要按那些旧段落重新启用 API 生成。

---

# LinguaDesk · 我的语言学习台

**版本：1.1.0（可安装的 PWA 源码工程，不是 APK）**

为三星 Android 手机及电脑浏览器设计的多学科微课 App：罗马尼亚语、英语、日语、德语、法语 + 数学。

## 现在就能使用的功能

- **课程库**：自带 **45 节**可离线使用的结构化课程：原有语言课 32 节（罗马尼亚语 14、英语 5、日语 5、德语 4、法语 4），新增数学 13 节。
- **每日推荐**：原有罗马尼亚语每日课和英日德法轮换不变；新增数学独立推荐下一节未学数学课。本地课库耗尽后不会假装自动出现新内容。
- **互动课程**：语言课包含词汇、语法、双语对话、自动批改与点读；数学课包含概念卡、公式、分步推导和自动批改。两类课程都能加入复习卡，只有正确提交答案才记为完成。
- **发音**：浏览器 Web Speech TTS（朗读语言按课种设定 ro-RO、en-GB、ja-JP、de-DE、fr-FR）。能否发音、发音是否标准由手机系统的语音包决定；罗语、英德法同时提供 IPA，日语重点是 N1 语感。
- **复习卡**：点按翻面，标记记住或未记住，自动安排下次复习。
- **本机持久保存**：保存到浏览器 localStorage。数据不会因为离开课程页而丢失，但清理浏览器数据、卸载浏览器或更换设备可能导致丢失，建议导出备份或启用 Drive。
- **数据进出**：导出/导入整个档案 JSON，备份包含 v1.1 内置课程完整结构化副本（含数学课程）以及学习状态，或导入符合模板的新课程 JSON。
- **Google Drive 云端同步（需配置）**：沿用原有 OAuth/文件名和数据版本；连接 Google 官方 OAuth 弹窗后可手动上传、拉取或合并课程与学习进度，新增 lessonArchive 静态课程备份，使用 `drive.file` 文件权限。应用不保存谷歌密码。
- **可选每日 AI 自动发布**：附带 Google Apps Script 发布器源码；需独立配置 OpenAI API Key 与定时任务，**默认不运行，也不包含 ChatGPT Plus 的 API 免费额度**。

## v1 → v1.1 升级指南（保留原有学习记录）

如果此前已部署 v1.0 并开始学习，**务必在旧 App 先点击「数据与同步 → 导出 JSON」备份**。然后：

1. 将 v1.1 的 `index.html`、`js/`、`css/`、`sw.js`、`manifest.webmanifest` 等文件上传到**同一 GitHub 仓库、同一 Pages 地址**，覆盖旧版程序文件，不要清空原网站的数据。
2. 在已安装的手机 App 中重新打开；若看到旧版，关闭 App 再开，或在 Chrome 中访问网站一次并刷新。`sw.js` 已升级缓存名称，能在新版本激活后替换离线文件。
3. 数学入口位于首页「数学专项」，或「课程档案 → 数学」。先试做数学第 1 课，并点「＋」保存一个数学概念。
4. 「数据与同步」仍然使用此前的 Google OAuth Client ID 与同一个 `linguadesk-data.json`，**不要创建第二套云端项目**。点击「手动同步」即可将数学学习进度和本版静态课程备份存入原 Drive 文件（有冲突时选择合并之前，先备份）。

本次版本 **沿用** `linguadesk_state_v1` 本机存储键和云端 `schemaVersion:1`。更新课库不会删除已有测验答案、完成状态、自制课程或卡片。Google Drive 文件夹名称暂留“语言学习档案”是为了向后兼容，数学也保存在同一档案。

如果你把 v1.1 部署到**不同域名或不同仓库路径**，浏览器本地数据无法自动跨来源迁移；请在原版导出 JSON，再到新版使用「从 JSON 恢复」。不要以为仅登录同一个 Google 账号就能自动授权同步。

## 新增数学专题（13 节）

路线为：指数／对数入门 → 对数法则 → e 的极限定义 → ln 与微积分 → 素数计数 π(x) → 复数平面 → ζ 级数 → 欧拉乘积 → 解析延拓与平凡零点 → 黎曼猜想 → 显式公式与振荡 → 误差上界 → 零点对称性。每课约 8–9 分钟，包含 3–5 张可收藏的数学概念卡、分步推理与一题自动判卷的互动测验。

**来源边界：** 可以检索到“解读黎曼猜想”旧聊天的主题和部分公式要点，但无法取得那条聊天的逐字全文、每道原练习的完整顺序。因此数学课是**按照已核实主题重新编写**的教材，并非“原封不动复制”。新增的练习是新编例题；原有知识主线和公式得到保留，但不能保证旧对话中的每个细节都已迁移。

数学公式以可离线显示的 Unicode 字符串呈现，不依赖外部 LaTeX CDN；一些高级公式是教学层面的简写，并在正文说明收敛范围、极点、忽略的修正项或尚未证明的条件。数学概念卡不强制朗读符号，避免系统 TTS 读错公式。

**数学还不会自动每天新增无限课程。** 当前可选的每日 AI 发布器只覆盖原有五种语言；以后若要自动扩充数学课，需要单独配置内容发布器和质量审核，不会冒充现有任务已接入。

## 5 分钟部署并安装到三星 Android 桌面

首次搭建需要一台电脑与 GitHub 帐号，之后手机可以像应用一样从桌面打开。

1. **解压** `LinguaDesk_语言学习台.zip`，得到 `LinguaDesk/` 目录。用 GitHub 新建仓库，例如 `linguadesk`。
2. 进入仓库 → **Add file → Upload files**，把 **LinguaDesk 文件夹里面** 的 `index.html`、`css/`、`js/`、`icons/`、`manifest.webmanifest`、`sw.js`、`.nojekyll` 等上传到仓库根目录。注意不要把整个 LinguaDesk 文件夹多套一层，否则 GitHub Pages 的根页面会找不到 `index.html`。
3. 在 GitHub **Settings → Pages → Build and deployment** 选择 **Deploy from a branch**、`main`、`/(root)`，保存，等待 GitHub 发布。页面地址通常为 `https://你的用户名.github.io/linguadesk/`。
4. 三星手机用 **Chrome** 打开发布的网址 → ⋮ 菜单 → **安装应用** 或 **添加到主屏幕**（菜单文案可能略有不同）。以后就可以从三星桌面图标打开独立应用窗口。
5. 打开后先使用本机课库做一个测验、添加一张复习卡，再进「数据与同步」导出一份 JSON 备份。

如果你只想在电脑上先预览：在解压目录执行 `python -m http.server 8000`，打开 `http://localhost:8000`。直接双击 `index.html` 用 `file://` 打开，浏览器通常会阻止 ES Modules；这不是本应用的正常运行方式。

**GitHub Pages 提醒：** Pages 网站本身会公开 HTML/CSS/JavaScript 和预置教材，但学习记录仅储存在你的浏览器与授权后的私人 Drive；不要在仓库放入密钥、密码或私人学习记录 JSON。

## 连接 Google Drive（一次性设置）

使用的是 Google 官方 OAuth 客户端，不需要把谷歌账号密码输入陌生网站：

1. 在 [Google Cloud Console](https://console.cloud.google.com/) 创建或选择自己控制的 Google Cloud 项目。
2. **APIs & Services → Library**，启用 **Google Drive API**。
3. 在 **Google Auth Platform / OAuth consent screen** 配置应用名称；个人测试可以使用 *External / Testing*，将你的 Google 账号加入 **Test users**（谷歌控制台具体导航会变化）。
4. 在 **Clients / Credentials** 创建 **OAuth client ID → Web application**。添加 **Authorized JavaScript origins**：例如 `https://你的用户名.github.io`，只填协议和主机名，**不要带 `/linguadesk/` 路径**。若你的 Pages 使用自定义域名，就填对应 HTTPS 原点。用户在 OAuth 平台可能看到谷歌的“未验证应用”提示，个人测试项目需要使用授权的测试账号。
5. 将生成的公开 **Client ID**（形如 `123...apps.googleusercontent.com`）粘贴到 LinguaDesk → 「数据与同步」→ 「连接我的 Google Drive」。点击谷歌授权窗口中的允许，再点击「手动同步」。
6. 首次同步创建 `LinguaDesk · 语言学习档案/linguadesk-data.json`。今后换手机，在同一网站部署地址用同一 Google 账号连接，点击「手动同步」即可恢复。若本地与云端都有修改，会提示选择版本或合并。

**注意：**

- 配置 Web OAuth Client ID 与 HTTPS 部署是云端同步的前提。本 ZIP 并不预先拥有你的谷歌授权，也不会绕过 OAuth 自动访问你的 Google Drive。
- `drive.file` 只授予本应用创建/打开的文件访问权限，而不是全盘任意操作。跨设备恢复最好使用相同的 OAuth 客户端 ID 与站点域名。
- Access Token 只保存在运行时内存，刷新页面需要再次授权；公开的 Client ID 是允许在客户端出现的，但 **API Key / Client Secret 不允许放在前端**。
- 首次测试云端前先导出本地 JSON。出现多设备冲突时建议先下载备份，再使用「合并两份记录」；AI 发布器与多个设备并发修改时仍存在竞态，重要进度请保留备份。
- Google OAuth 控制台对于测试账号、授权应用、过期令牌和同意屏幕有自身规则；如果连接失败，请先确认页面是 HTTPS、来源完全匹配并且该账号已被批准为测试用户。

## 每天由 AI 准备新课（可选高级配置）

见 `optional-daily-publisher/README.md`。运行脚本后，每天会生成：

- 罗马尼亚语 A0–A1 新课一节；
- 英语、日语、德语、法语按顺序轮换一节；
- 结构化 JSON 追加在用户自己的 Google Drive 档案 `customLessons` 中，手机端手动同步即可看到。

发布器需要单独的 OpenAI API 账号/密钥、API 可用额度和 Google Apps Script 定时触发器。应用默认不会读取现有 ChatGPT 每日自动任务，也不会从其他会话实时拉取消息。未经以上设置，App 只会推荐预置课库的下一课，不会实时生成无限新课。

## 历史课程是怎样迁移的

- **罗马尼亚语第 1–11 课**：按此会话中已出现的内容重新编排为可交互复习课；并非原聊天组件的像素级复制。后续罗语新课从第 12 课开始。
- **英语第 1 课、日语第 2 课**：按照能核实到的历史提要整理为复习课；当前无法原样调取所有旧对话的每一个发音卡和选项卡。
- **英日的新课、德法课程**：为 App 新编的示例微课，不冒充从你的旧聊天无损导出。
- 如需将更多旧课程恢复成可互动形式，请看 `docs/历史课程导入提示词.md`，将历史聊天原文转换成 JSON 后导入应用。**OneNote 纯文字本身不会包含交互逻辑。**

## 维护和测试

`npm test` 运行原有语言与新增 13 节数学课程答案、结构、排课及复习机制的数据测试。`node tests/smoke.mjs` 运行不依赖浏览器的界面逻辑冒烟测试。

测试状态：上述 Node 脚本测试已通过。当前制作环境拦截 Chromium 对本地与测试网页的导航，**尚未完成三星真机安装、浏览器语音播放和 Google OAuth 同步端到端测试**。这些项目需要你在部署后首次试运行，不能据此声称已在你的手机上验证。

## 不需要编译 APK

本工程是 **PWA**（Progressive Web App），安装方式是 Chrome 的「安装应用」。它有主屏幕图标、独立窗口、缓存离线课文，与原生 APK 的安装机制不同。首次获取网页资源和配置 Google Drive 需要网络；手机系统语音离线能力取决于已安装的语音数据。

## 可选升级：旧聊天课程优先同步发布器（2026-11-29）

`optional-daily-publisher/Code.gs` 已升级为**先归档并核对旧聊天课程、后调用 AI 发布新课**。详细操作见 `optional-daily-publisher/README.md`。它需要你将旧聊天内容转换成 JSON 放入 Google Drive 的旧课收件箱，并维护 `history-manifest.json`；独立 Apps Script 无权直接遍历私人 ChatGPT 对话。

默认模板 `inventoryComplete:false`、`chatTasksActive:true`，因此**在未完成旧课清单、未确认当天 ChatGPT 微课入库前不会发布新课**。替换已部署 Apps Script 中的 `Code.gs` 后才会生效；更新下载 ZIP 本身不会修改你账号里的脚本，也不会自动更改现有 ChatGPT 每日课程任务。
