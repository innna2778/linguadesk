# LinguaDesk v1.3 — Google Drive 双档案修复

## 修复了什么

旧版按文件名称搜索 `linguadesk-data.json`，同一 Google Drive 下存在两个叫“LinguaDesk · 语言学习档案”的文件夹，导致客户端偶尔使用错误文件。

本版将手机当前有访问权限的学习数据文件固定为 `1citlNOth7n0P8X1SafmAv7daEjUnEpXJ`，并阻止自动创建第三份同名文件。

2026-12-04 已将 23 节已归档聊天课与手机的 4 项已完成课程、5 条答案、5 张单词卡合并到两份文件中，并各自建立云端备份。

## 安装

把文件夹 **LinguaDesk/** 内用于网站运行的文件和文件夹上传到你现有 GitHub Pages 仓库的**根目录**：index.html、sw.js、manifest.webmanifest、.nojekyll、js/、css/、icons/。不要多嵌套一层 LinguaDesk/。

上传 GitHub 后在三星手机退出 PWA，重新打开、刷新并从“数据与同步”页面点击**手动同步**。遇到本机与云端不同，先导出本地 JSON，再选“合并两份记录并上传”；不要点击“使用本机版本（覆盖云端）”。

预期首页显示 47 节；已提交并答对 4；待复习单词卡 5。如果本机当日记录有新变化，数字可能更大。

## 很重要：Apps Script 也要统一目标

在项目设置 → 脚本属性中将 DRIVE_FILE_ID 修改为：
`1citlNOth7n0P8X1SafmAv7daEjUnEpXJ`

历史清单 HISTORY_MANIFEST_ID 与收件箱 HISTORY_INBOX_FOLDER_ID **保持原值不变**。每日触发器 syncOldLessonsOnly **保持启用**。

原 ChatGPT 每日任务中固定的云端文件 ID 也应改为上述新 ID，以避免以后再写入另一份档案。

未完成旧课清单时，ready=false 是预期安全状态，不能将 inventoryComplete 直接改为 true。

备份已建立：原聊天主档案备份文件和手机档案备份文件都在 Google Drive 各自文件夹里。
