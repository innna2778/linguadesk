# LinguaDesk · 免费 API 替代方案：ChatGPT 定时任务 + Google Drive

> 2026-11-29 更新。此 Apps Script 中**不再包含 OpenAI API 生成调用**。保留它只为可选的历史课程收件箱核对；真正的每日教学由用户已经启用的两项 ChatGPT 定时任务承担。

## 今天已处理

- 已在原有 `LinguaDesk · 语言学习档案/linguadesk-data.json` 原地添加 `ro-chat-12`，不覆盖内置简写课程 `ro-12`。
- 已先备份修改前的主档案，云端回读可看到 `ro-chat-12`，包含课文、IPA、变位、对话、三题、讲解。
- App v1.2 优先展示聊天原课，支持三题逐题判分；原课程/数学课和复习数据结构不变。
- 两项原 ChatGPT 每日微课任务已添加「先核对旧课、再生成、保留结构化 JSON、尝试 Drive 归档、写后回读确认」要求。需要以任务的**实际运行结果**为准：若其运行环境没有 Drive 工具授权，就会声明“尚未同步”，提供 JSON 备选，不能假称自动归档成功。

## 1. 如何关闭旧的收费发布器

你打开的 Apps Script 项目里以前有 `publishDailyLessons`，会调用 `https://api.openai.com/v1/chat/completions`，因 API 余额不足得到 429。

1. 在 Apps Script 左侧「触发器」（闹钟）里删除所有 **`publishDailyLessons`** 的每日触发器。**这不会影响 ChatGPT 每日微课任务**。
2. 把原来的 `代码.gs` 替换成此包 `Code.gs`。保存。新代码**完全不含 API Key / UrlFetchApp 的 OpenAI 生成调用**。
3. 可先手动运行 `disableLegacyApiTriggers`，进一步删除旧触发器。
4. `syncOldLessonsOnly` 是可选的旧课收件箱同步器，只有配置了 `DRIVE_FILE_ID`、`HISTORY_MANIFEST_ID` 和 `HISTORY_INBOX_FOLDER_ID` 后才可运行。旧课清单不全会继续导入能核实的项目，但**不得认定全部旧课已经同步**。
5. 如果需要每天从旧课收件箱同步（只是 JSON 导入，不会生成课程），设置上述三个脚本属性，然后执行 `setupDailyTrigger`；会创建 `syncOldLessonsOnly` 的每日触发器，且自动清理旧 API 发布触发器。

请勿把 API Key 粘贴到网站客户端、公共 GitHub 仓库或新脚本中。原来的 `OPENAI_API_KEY` 项目属性已不再需要，可以自行删除。

## 2. 新课如何进入 App

- ChatGPT 每日任务生成新课前，核对可访问的聊天旧课和 Drive 中 `state.customLessons`；若确认有漏课，应先同步；若旧课不可访问则暂缓发布并告知。
- 新课必须有 `id,lang,number,title,subtitle,minutes,vocab,grammar,dialogue,quiz,pronounce`，可加 `extraExercises`、`sourceContent`、`sourceChatId`、`sourceDate`。
- 成功取得 Google Drive 写权限时，任务应先备份，再把新课追加到**同一个** `linguadesk-data.json` 文件（ID `1GOVbYIz0mGCvBGOf8QH-2Q2Tdn2REvCP`），并回读确认。
- 如果任务未获得工具权限或执行失败，必须提供可下载/复制的 JSON 并明确说明未同步。不能认为定时任务已经自动关联文件库。
- 在 LinguaDesk「数据与同步」点击「手动同步」，获取新课。如果本机进度已变化，先导出本机备份，再选择合并。

**注意**：ChatGPT 的定时任务本身是否可以在未来运行时访问与写入 Google Drive，需要第一次实际运行验证；这里没有将其描述为已完成的端到端自动化。任意私人聊天的历史消息也无法从 Apps Script 直接全量读取。旧课清单还需要逐步核对。

## 3. 数据与测试边界

- 本程序为 PWA，可用 Chrome 安装到 Android 桌面；需要把升级后的工程上传到原 GitHub Pages 项目，**同一个 URL** 才能沿用手机已有 localStorage 记录。
- Apps Script 新版的功能只有历史 JSON 校验/导入，且需要你事先配置完整的旧课清单。不会产生额外 OpenAI API 费用。
- 一份云端档案在两台手机同时同步可能出现冲突；先导出备份，切忌静默覆盖。
- 不要将 Google Drive 档案、OAuth 凭据或用户数据提交到公开 GitHub 仓库。

## v1.6.2 结构化语法（发布格式）
继续保留原有 `grammar` 字符串（旧版兼容及原文），新增可选的 `grammarBlocks` 数组。每个对象是一项独立知识点，支持：`type`（rule/conjugation/example/demonstrative/pronunciation/comparison）、`title`、`paragraphs` 字符串数组、`headers` 与 `rows` 表格、`examples`（text/en/zh）、`tokens`（term/gloss/note）、`tip`、`collapsed`。参见 `../docs/grammar-blocks-example.json`。新课程建议同时输出两个字段；不应丢弃或改写历史原文。旧课导入器保留完整对象，不需要修改云端 schemaVersion。ChatGPT 定时任务提示词需另行更新；本地工程更新不会自动改变定时任务。

## v1.6.3 全课程阅读规范
新课程发布时请同时输出原始 `grammar` 与经过知识点分卡的 `grammarBlocks`，每块使用具体标题，短段落、独立例句、变位/辨析表、公式数组 `formulas`；避免将词义、例句、发音与语法说明塞进同一个字段。保留原始资料，不自动修改题目、答案或学习数据。应用兼容未结构化课程；外部 ChatGPT 定时任务需另外更新提示词。
