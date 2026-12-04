# LinguaDesk v1.4 · 外观主题升级

在右上角新增「◐ 外观」按钮；选择 **经典绿意、Frutiger Aero、Fluent Design、Aero Glass**，以及 **日间、夜间、跟随系统**。共四套风格、两种显示配色及系统自动切换。

- 在三星 Android 手机、平板和电脑浏览器上均可打开设置。
- 视觉配置只存在当前设备的 `localStorage`（`linguadesk-appearance-v1`），不修改任何课程、完成情况、答题、复习卡或 Drive JSON 数据。不同设备可各自选择喜好的主题。
- 所有主题只使用 CSS 渐变、透明度、背景模糊，不依赖外部图片、CDN 或付费字体。
- 保留 v1.3 的统一 Google Drive 文件定位与历史课程功能。

## GitHub Pages 更新方法

解压 **LinguaDesk_v1.4_主题升级补丁.zip**，把下面 **4 个文件**按原目录放进仓库：
- `index.html`（根目录）
- `css/themes.css`（新文件）
- `js/themes.js`（新文件）
- `sw.js`（根目录）

另外还需要把 `css/app.css` 替换为 v1.4 包中的版本吗？**不需要**，因为本版把全部主题样式放在新文件 `css/themes.css`，且原 `app.css` 不变。

GitHub 提交后，重新打开 App。PWA Service Worker 会更新缓存。如仍显示旧版，完全关闭 App 重新打开，或用浏览器访问网站刷新。

注意：由于 v1.4 仍然以 v1.3 为基础，若当前线上版本早于 v1.3，请使用 **v1.4 完整工程**中网站相关文件而不是只安装主题补丁。

## 安全提醒

网站文件升级不会自动修改 Google Drive 主档案。升级前先在 App「数据与同步」导出 JSON 存档。GitHub Pages 使用 HTTPS 才能进行 Drive OAuth。
