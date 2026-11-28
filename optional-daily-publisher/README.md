# 可选：Google Apps Script + OpenAI API 每日新课发布器

**此功能是可选的，默认未启用。** 本地 PWA 不会自行调用任何 AI 接口。只有你本人完成以下设置，才会每天尝试自动生成课程。

1. 先将 LinguaDesk PWA 部署到 HTTPS、连接 Google Drive 并首次手动同步，确认 Drive 中出现 `LinguaDesk · 语言学习档案/linguadesk-data.json`。
2. 在浏览器打开 [script.google.com](https://script.google.com) 新建脚本项目，将 `Code.gs` 粘贴进编辑器。项目设置中将时区设为所需时区（例：Asia/Shanghai）。
3. 在「项目设置 → 脚本属性」添加 `OPENAI_API_KEY`（你自行申请的 OpenAI API 密钥；**ChatGPT Plus 不等于 API 免费额度**）以及 `DRIVE_FILE_ID`（`linguadesk-data.json` 的 Google Drive 文件 ID，注意不是文件夹 ID）。**不要**把密钥写进网站前端源码或发在聊天里。
4. 在脚本编辑器运行一次 `setupDailyTrigger`，按谷歌官方弹窗授权。此操作会创建一个每日大约在 8–9 点执行的时间触发器。
5. 可手动运行 `publishDailyLessons` 测试，查看执行日志以及 Google Drive 中 JSON 的 `customLessons`；在 LinguaDesk → 数据与同步中点击「手动同步」，把新课拉回设备。首次修改前，建议先从应用导出本机 JSON。

## 数据保护与限制

- 发起请求使用 OpenAI API，需要单独计费并联网；API 模型实际支持情况与价格可能变化，需要你自行确认。
- Apps Script 的定时器不是精确到分钟的通知系统。
- 云端 JSON 仍由应用与脚本共同使用：脚本会读出、追加新课再写回；同时两台设备编辑时可能发生冲突，因此在 App 中已加入**合并两份记录**选项。脚本虽重新读取后写回，但并发写入仍存在覆盖风险。重要进度请定期导出 JSON。
- 自动生成课文可能有语言错误；高阶语法、IPA 和练习答案建议核对。应用先校验 JSON 必填字段，但不能替代语言教师的事实核验。
- 脚本生成罗马尼亚语每天一节，英日德法按每日轮换生成一节；这与用户已有 ChatGPT 课程自动任务互不关联。
- 要暂停发布，请在 Apps Script 「触发器」中删除 `publishDailyLessons`，避免产生继续的 API 费用。
