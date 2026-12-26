# LinguaDesk V2.0 · L0 / L1 同步实验

默认分支 main 在核对时为 ab7bd3f。Android 基线 fix/android-rc30-sync-feedback 为 4aa9473，app/build.gradle.kts 标记 1.0.0-rc.30，versionCode 32，GitHub Android preview 的 push 构建成功。本次在 feature/android-v2-l1-sync 独立提交，未改包号。工作区开始时无仓库，通过 GitHub 读取固定提交的相关文件，无法检查个人电脑未提交修改或手机 APK。当前环境无 Android SDK 和 Gradle，未构建新 APK。

## 两个入口

- Android 的 tools/prepare_web.py 在构建时改写 app-release234.js。手动同步由 syncFromClick 取得授权与锁，performSync 通过 drive.findData → readData → getMetadata 比较主档读取前后时间、大小、摘要，合并 IndexedDB 的 store.fullState。获进度写授权时，RC30 即使无变化也会经 MainActivity.progressSyncWrite → NativeDrive.syncProgress 再读全档。之后 replaceLocal → pullPublished（含独立分科）→ 更新界面。前台自动同步共用 performSync。
- 单独上传由 extras-inline.js 的 androidAction 触发 authorizeProgressWrite，原生并行核对两个 permissionId，再读取 store.progress，调用 progressSyncWrite。无变化返回，有变化按原流程读取元数据、复制、完整回读备份、检查并发、写入、完整回读确认。该入口没有前一次主档读取，保持原样。
- 两个手动入口沿用 syncTone → ToneGenerator，使用媒体音量，成功 ACK、失败 NACK。新增本机开关，默认开启，localStorage 独立于学习档案。测试只验证调用次数和参数，未测系统静音、勿扰、切后台、息屏或真机可听性。

## 实验与边界

仓库根目录使用 Python 3 和 Node 24 运行以下命令。

~~~sh
node android/tests/progress-upload-rc28.test.mjs
node android/tests/sync-l1.mjs
~~~

第二个脚本生成并语法检查 Android 入口，执行实际 JS 点击、合并和拉取流程，模拟原生 RPC、Drive、课程分片、存储和 UI。每次重置为同样的合成数据，约 512 KiB 正文，每次模拟传输固定 4 ms 加每 128 KiB 1 ms。两次身份请求并行。课程清单简化为一次传输。未接入正式数据。cold 每轮新建 JS 上下文，warm 预跑一次再复用，计时从点击到处理结束，不含建 VM 或 Android 启动。每组 5 次，毫秒为实际脚本耗时，字节按模拟 JSON 计，不含协议开销。false 关闭快速比对，true 开启。same 为无变化，one 为本地多完成一课，both 为两端各多完成一课。

无变化且已授权写入时，重复读取与初次下载是最大的单次传输。现在仅在已核对的快照和合并后进度序列化一致时省去重复读取，忽略全局时间戳，缺失校验信息、异常结构、过大进度或卡片未排序退回原流程。后续云端修改留待下次同步。其他场景请求数不变，计时波动不能说明提速。模拟验证断网、主档变动、写前冲突、回读失败、只读、双端保留、重复导入和提示音，未执行 Kotlin 或真实数据库迁移。已有写前检查与写入之间仍有竞态窗口，冲突中止后需重试。

回退时将 extras-inline.js 的 reuseConfirmedProgress 改为 false 并重新构建，或撤销本次提交。下一步在隔离账号和三星真机测量授权、真实分科下载、数据库写入和重绘，验证签名、旧档恢复、后台提示音，再决定上传优化。

## 测量记录

~~~text
route scenario vm reuse median_ms max_ms requests bytes median_stage_ms
manual same cold false 41.02 45.51 5 1049070 meta=8.28,download=8.17,nativeRead=8.15,catalog=4.22
manual same cold true 28.51 29.46 4 524611 meta=8.26,download=8.14,catalog=4.13
manual same warm false 33.78 35.91 5 1049070 meta=8.26,download=8.24,nativeRead=8.23,catalog=4.16
manual same warm true 22.88 23.82 4 524611 meta=8.24,download=8.14,catalog=4.12
manual one cold false 75.65 144.69 11 2622612 meta=16.71,download=8.18,nativeRead=8.34,copy=4.15,backupRead=8.21,patch=8.21,confirm=8.21,catalog=4.19
manual one cold true 81.77 97.86 11 2622612 meta=17.18,download=8.32,nativeRead=8.25,copy=4.17,backupRead=8.18,patch=8.27,confirm=8.43,catalog=4.27
manual one warm false 76.83 108.16 11 2622612 meta=16.67,download=8.25,nativeRead=8.24,copy=4.16,backupRead=8.18,patch=8.21,confirm=8.17,catalog=4.16
manual one warm true 75.11 77.46 11 2622612 meta=16.56,download=8.19,nativeRead=8.18,copy=4.13,backupRead=8.16,patch=8.14,confirm=8.18,catalog=4.14
manual both cold false 75.33 77.68 11 2622642 meta=16.57,download=8.15,nativeRead=8.15,copy=4.13,backupRead=8.15,patch=8.16,confirm=8.18,catalog=4.14
manual both cold true 78.71 82.20 11 2622642 meta=16.83,download=8.16,nativeRead=8.21,copy=4.21,backupRead=8.18,patch=8.25,confirm=8.21,catalog=4.18
manual both warm false 92.17 105.56 11 2622642 meta=16.66,download=8.20,nativeRead=8.24,copy=4.13,backupRead=8.26,patch=8.18,confirm=8.19,catalog=4.14
manual both warm true 76.22 85.68 11 2622642 meta=16.51,download=8.15,nativeRead=8.17,copy=4.11,backupRead=8.18,patch=8.23,confirm=8.21,catalog=4.16
upload same cold false 15.02 46.32 3 524485 identity=4.16,nativeRead=8.17
upload same cold true 20.66 27.17 3 524485 identity=4.18,nativeRead=8.23
upload same warm false 15.63 19.93 3 524485 identity=4.14,nativeRead=8.17
upload same warm true 15.23 17.23 3 524485 identity=4.16,nativeRead=8.14
upload one cold false 61.24 88.10 9 2098027 identity=4.22,nativeRead=8.19,meta=8.30,copy=4.18,backupRead=8.16,patch=8.22,confirm=8.19
upload one cold true 55.62 72.80 9 2098027 identity=4.14,nativeRead=8.20,meta=8.33,copy=4.18,backupRead=8.16,patch=8.17,confirm=8.17
upload one warm false 57.57 69.33 9 2098027 identity=4.11,nativeRead=8.13,meta=8.27,copy=4.12,backupRead=8.15,patch=8.18,confirm=8.15
upload one warm true 56.33 59.08 9 2098027 identity=4.12,nativeRead=8.14,meta=8.27,copy=4.12,backupRead=8.14,patch=8.18,confirm=8.16
upload both cold false 56.91 62.30 9 2098051 identity=4.14,nativeRead=8.18,meta=8.28,copy=4.16,backupRead=8.17,patch=8.19,confirm=8.18
upload both cold true 65.57 76.53 9 2098051 identity=4.15,nativeRead=8.27,meta=8.42,copy=4.16,backupRead=8.46,patch=8.19,confirm=8.26
upload both warm false 61.80 63.66 9 2098051 identity=4.15,nativeRead=8.16,meta=8.42,copy=4.15,backupRead=8.27,patch=8.39,confirm=8.18
upload both warm true 62.86 71.36 9 2098051 identity=4.33,nativeRead=8.42,meta=8.50,copy=4.22,backupRead=8.40,patch=8.25,confirm=8.32
~~~
