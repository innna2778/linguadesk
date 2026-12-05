# LinguaDesk v1.6.2 · 语法重构

基于用户提供的完整 GitHub 工程，而非另建 App。更新 js/app.js、js/grammar-panel.js、js/grammar-examples.js、css/grammar-panel.css、index.html、sw.js；保留课程、数学、复习、Drive 绑定、原文归档和本机存储键。沿用 v1.6.1 网络优先缓存热修复并增加新资产缓存。新语法支持分卡、变位表、例句、逐词解析、提示、折叠、主题及 RTL 外语例句。旧课按标点分段或保留既有特殊卡片；罗语聊天第1课原文精确匹配时使用人工整理的三卡版，其他旧课不假定已经人工结构化。新课可选 grammarBlocks，同时保留 grammar 字符串。

## 安装
1. 在现有 App 导出本机 JSON 备份，保存在私人位置。不要上传至 GitHub。
2. 解压本 ZIP，把内部文件覆盖上传到原 GitHub Pages 仓库原目录（不要创建额外一层目录）。保留同一网站 URL，不清空站点存储。
3. 等 GitHub Pages 部署完成，关闭再打开 App，联网刷新。打开罗语聊天第1课核对三张语法卡。
4. 不要把私人课程主档或学习记录放进公开仓库。原 ZIP 中的“原文修复候选”JSON未包含在这个部署包内；若原仓库已经有该文件，请检查可见性并按需移除，公开历史可能仍有副本。

## 测试及边界
npm test 的六组通过（旧测试的归档按钮文案已与 v1.6.1 界面同步），所有预缓存路径存在。旧 Apps Script guard 测试仍期望已弃用的收费 API 生成行为，与当前只同步旧课的实现不一致，本次不恢复该 API。浏览器环境阻止访问测试 URL，因此真实移动端页面、Service Worker 升级及真实 Drive 授权端到端尚未验证。未修改云端数据或部署 GitHub，未修改聊天自动任务。发布格式见 optional-daily-publisher/README.md。
