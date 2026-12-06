# LinguaDesk v1.6.5 · 原课专库与共享口型组件

覆盖安装，保留原 URL 和浏览器存储键。先导出 JSON 备份；上传根目录、release-165 目录、sw.js 和 refresh-v165.html。确认 Pages 部署成功且 VPN 能访问 github.io 后，打开 refresh-v165.html，点击检查并打开新版。不要清除网站数据。

- 正式课库只读取 state.customLessons 中具有 kind=chat-original、课号、来源 ID/URL 和原课文字的记录。内置语言及重编数学课均退出正式课库，新的备份不再附带静态课程；原答题、完成和复习记录不删除，不擅自将旧课的完成标记映射为原课完成。
- 2026-12-06 备份包含 33 节原课：罗语 13，英日德法各 5。罗语第 14 课原文仍待补录；日语第 6 课并非正式课。没有聊天原课的新设备需恢复备份或手动同步。
- 所有语言共用 rich-sections.js。德语第 5 课通过来源文字匹配恢复 mögen/gern 句型卡、原文 ich/du 两动词变位对照、ö/ü 双口型过渡图、原课两条听读练习及链接；不执行归档内原始 SVG 或 HTML。法语口型保持原样。词汇卡仅在显示层去除完全相同的词条，原数据不动。
- 今后课程应提供 sourceContent/sourceRaw、sourceChatId/sourceUrl、kind=chat-original；grammarBlocks、richSections.grammar、richSections.rules、richSections.mouth、richSections.listen、richSections.pronunciationNotes 按实际原课填写，无图示的课不虚构图示。mouth 支持 shape=wide/round/transition；transition 另有 from、to、fromShape、toShape。图形为重建示意，语音为系统 TTS 或原课外部链接，不宣称原音频复原。
- optional-daily-publisher 的本地脚本已更新原课审核规则；未部署到现有 Apps Script，也未修改 ChatGPT 定时任务。部署包不包含私人 JSON 备份或 OAuth 密钥。
