# LinguaDesk v1.5 — 云端内容对齐修复

## 症状与根因

直接在 Google Drive 中增加历史课程时，主存档 `state.updatedAt` 可以保持不变。v1.4 仅依据这个时间戳和上次同步记录判断云端变化，导致明明有新课却提示“已是最新版本”。

v1.5 在 `js/app.js` 增加 `remoteContentChanged`，即使时间戳相同，只要标准化后的云端与本机实际内容不同，就识别为变化并执行安全同步流程。未更改本机时会拉取云端；本机和云端同时更改时出现冲突窗口，请先备份并选择合并，**不要使用本机覆盖云端**。

## 安装步骤

在 GitHub Pages 仓库根目录覆盖：
- `js/app.js`
- `sw.js`

GitHub 页面部署更新后，在 Android PWA 关闭重开；如果仍显示旧版本，可以在 Chrome 浏览器里刷新 GitHub Pages 链接并重新打开 PWA。先点“数据与同步 → 导出 JSON”，然后“手动同步”。

## Apps Script 日志计数修复（可选但建议）

原脚本的 `verifiedHistory_` 只认可 `transcribed` 和 `reviewed-reconstruction`，但罗语第1–9课按用户提供的原始正文存档，`sourceCapture` 为 `user-pasted-original`。所以明明存在32节却显示 `verified:23`。

在 Apps Script 项目中更新 `optional-daily-publisher/Code.gs` 的对应代码，或者仅将两个 `['transcribed','reviewed-reconstruction']` 数组都改为 `['transcribed','reviewed-reconstruction','user-pasted-original']`；第112行附近的错误文字也相应更新。不要动脚本属性、触发器或数据库。之后 `syncOldLessonsOnly` 预计 `verified:32, total:32, pending:[]`，但 `ready:false` 依然正常，因为 `inventoryComplete:false`。

## 数据安全

此补丁不预置或修改课程数据，不修改 OAuth Client ID、Drive 文件 ID、主题和学习记录。源码检查中的预期归档：32节聊天课程（13节罗马尼亚语 + 19节英日德法），原45节内置课程按替代逻辑去重。若未出现课程，请先导出本机 JSON 并保留冲突提示截图，切勿反复选择“覆盖云端”。
