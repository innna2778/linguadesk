# LinguaDesk Android L3 · 智能复习与错题本

基线为 feature/android-v2-l2-lookup 的 5fafabb，开发分支 feature/android-v2-l3-review。保留原包号，构建时仅替换 Android WebView 入口。未触碰在线版、课程发布或真实学习数据。

## 使用

首页选择「开始复习」或「待订正」。在课程和词典中手动添加复习卡。卡片先展示问题，翻面后显示答案、解释与四档时间预览。忘记表示回忆失败，困难表示吃力但想起来了。默认每天可学约 20 张新卡，可选 5、10、20 分钟或不限，按本地零点重置，每张估算 30 秒。这个预算只限制首次评分，到期旧卡优先且不限数量。

随堂答错和已完成后的重练错答都会进入本机错题本。可查看最近一次错误答案、累计错误次数、正确答案和解析。选择「回原题重做」会按课程 ID、题序、题面和标准答案核对后跳转，改题时提示核对。原题答对后移至「已订正」。评分不代替订正。新错题需要手动点「加入复习」才制卡。已制卡的题目保留制卡时的快照。

## 调度与数据

- 使用 [FSRS-6 算法说明](https://expertium.github.io/Algorithm.html) 和 [py-fsrs 参数及公式](https://github.com/open-spaced-repetition/py-fsrs/blob/main/fsrs/scheduler.py)。固定默认参数，目标保持率 90%，无随机抖动和个体训练。间隔取整天，按经过的完整 24 小时区分短期和长期复习。LinguaDesk 将忘记设为 10 分钟后重学。估计概率仅用于安排，不是实测正确率。
- 新卡首次四档间隔为 10 分钟、1 天、2 天、8 天。旧卡在首次评分前保留到期日，首次评分时用旧间隔估计稳定性、难度初始值 5。无旧评分明细时不虚构记录。
- 卡片内 fsrs6.events 存储事件 ID、时间、评分、版本。按 ID 去重、时间及 ID 排序重放。相同 ID 不同评分会停止合并。原生上传合并并发日志，必要时标记 pending，L3 读取时由 JS 重算。混用旧客户端无法保证保留并发评分。原生进度仍有 4 MiB 限制，未压缩长历史。
- 错题本 reviewErrors 属于本机 IndexedDB 进度，可随完整 JSON 备份恢复。常规进度上传不含错题本，手动制成的卡片及评分日志参与进度合并。旧记录只能恢复仍保存为错误答案的题目，无法找回已被正确答案覆盖的旧错答。新卡预算为本机偏好。

## 验证

在仓库根目录执行以下命令。浏览器测试需 Python Playwright 和 Chromium。

~~~sh
node android/tests/review-l3.test.mjs
python3 android/tests/review-l3.py
python3 android/tests/lookup-l2.py
node android/tests/progress-upload-rc28.test.mjs
node android/tests/sync-l1.mjs
~~~

已通过上述测试。L3 使用隔离数据、实际 IndexedDB、Android 生成的评分／答题／合并代码以及简化页面和路由，验证 360 px 离线操作、重练、错题回链、制卡、四档、重复点击、重载、双端评分合并和旧卡恢复。L1 的 120 次模拟对照和 L2 两种阅读模式均通过。

尚未运行 Kotlin ReviewJournalL3Test、完整 Android 构建、真机手势或实际 Drive 双机测试。下一步在有 Android SDK 的环境运行 gradle -p android :app:testDebugUnitTest :app:assembleDebug，验证隔离账号下的双端上传与回读，再评估发布。回退前导出完整 JSON，在开发分支撤销本次提交并重新构建，避免旧客户端继续写入 L3 日志。
