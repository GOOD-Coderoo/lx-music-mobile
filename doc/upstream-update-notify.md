# 上游更新提醒配置说明

## 一、工作机制

| 环节 | 由谁负责 |
| --- | --- |
| 自动检查 | GitHub Actions 定时任务，每天北京时间 **09:00** 与 **21:00** 各运行一次 |
| 通知 | 创建 Issue 并指派给仓库所有者，由 **GitHub 自己**发送邮件 |

不需要配置任何 SMTP 服务器或邮箱授权码。

相关文件：

| 文件 | 作用 |
| --- | --- |
| `.github/workflows/upstream-update-notify.yml` | 检查上游新版本，创建并指派 Issue |
| `.github/workflows/release.yml` | 构建 APK 并发布 Release |

## 二、判断逻辑

1. 用 GitHub API 取上游 `lyswhut/lx-music-mobile` 最新正式 Release 的 tag（排除 draft 与 prerelease）。
2. 取本仓库最新正式 Release 的 tag，视为「已同步到的版本」。
3. 用 `sort -V` 做语义化版本比较，**仅当上游版本更高时**才提醒。
4. 有更新时拉取上游该 Release 的说明正文，去掉 `### File MD5` 段落等噪声，写进 Issue 正文。

## 三、去重机制

以「是否存在针对该版本的未关闭 Issue」去重：

- 创建 Issue 时带上 label `upstream-update`，标题固定为 `上游更新提醒：v<版本>`。
- 每次检查先用 GitHub 搜索 API 查 `is:open label:upstream-update` 且标题含该版本号的 Issue。
- 已存在则跳过创建，并在 Actions 运行摘要里说明「该版本已提醒过」。

因此：**关掉该 Issue，下一次检查遇到同一版本会重新提醒**。这样既不会每天两次重复轰炸，又保留了手动重置的手段。

## 四、必须满足的前提

### 1. 仓库已开启 Issues

路径：**Settings → General → Features → Issues**。

当前该仓库的 Issues 已开启（`has_issues: true`）。若以后被关闭，workflow 创建 Issue 会失败。

### 2. 账号通知设置

邮件由 GitHub 发送，能否收到取决于你的 GitHub 账号设置：

**Settings → Notifications**：

- 勾选 **Issues**（在 "System" / "Subscriptions" 相关分组里）
- 确认 **Email** 通知渠道处于开启状态
- 确认已启用的邮箱是你要接收通知的那个，且已验证

> 关键点：Issue 指派通知发给**被指派者**。本 workflow 指派给仓库所有者 `GOOD-Coderoo`，也就是你本人。
> 如果收不到邮件，先在 GitHub 上手动创建并指派一个 Issue 给自己，验证通知通道是否正常。

### 3. workflow 权限

workflow 中已声明：

```yaml
permissions:
  issues: write
  contents: read
```

`issues: write` 是创建 Issue 与指派所必需的。若仓库的 Actions 策略限制 GITHUB_TOKEN 权限，需要放开。

## 五、如何验证

1. 打开 **Actions → 上游更新提醒 → Run workflow** 手动触发一次。
2. 查看运行日志：
   - 「对比上游与本仓库版本」会打印上游与本仓库的版本号。
   - 若上游版本未超过本仓库版本，会走到「无更新」，**不会**创建 Issue，属正常现象。
3. 想强制验证通知通道，有两个办法：
   - 在 GitHub 上手动建一个 Issue 指派给自己，验证邮件是否到达。
   - 或先关闭已存在的提醒 Issue，让下一次检查重新创建。

## 六、应用内更新的来源

应用内「检查更新」不再访问上游，全部指向本 fork：

- 版本信息：`src/utils/version.js` 中的 `address` 列表，读取本 fork 的 `publish/version.json`
  - `https://raw.githubusercontent.com/GOOD-Coderoo/lx-music-mobile/master/publish/version.json`
  - 以及三个 jsDelivr CDN 地址（`cdn` / `fastly` / `gcore`），依次回退
- 安装包：`https://github.com/GOOD-Coderoo/lx-music-mobile/releases/download/v<版本>/lx-music-mobile-v<版本>-<abi>.apk`

仓库归属统一由 `src/config/constant.ts` 中的 `UPDATE_REPO_OWNER`、`UPDATE_REPO_NAME`、`UPDATE_REPO_BRANCH` 三个常量控制，需要换仓库时只改这三处。

> 注意：上游与本 fork 同一版本号的 APK 签名不同。若安装包来自上游，会因签名不一致而无法覆盖安装。因此**不要**把上游的 `npm`、`gitee`、`stsky` 源加回 `address` 列表。

## 七、版本号不变时如何重新出包

需求是「版本号不变，但要能覆盖安装旧的」。`release.yml` 已处理：

1. `Remove existing release and tag` 步骤先删除已存在的同名 Release 与 tag（`gh release delete --cleanup-tag`）。
   若 Release 不存在但残留 tag，也会单独删除。
2. `Release` 步骤重新创建同名 tag 与 Release，并显式设置 `overwrite_files: true`，确保同名资产被替换。

覆盖安装的前提（这两点必须同时满足）：

- **签名一致**：使用同一个 keystore 签名。当前构建优先使用 `KEYSTORE_STORE_FILE_BASE64` secret，未配置时回退到仓库内 `android/app/debug.keystore`。
- **versionCode 不降低**：`versionCode` 来自 `package.json` 的 `versionCode` 字段（当前为 `81`），只要不减小，系统就允许覆盖安装。

因此「版本号不变」指 `package.json` 的 `version` 保持 `1.9.4`，`versionCode` 保持 `81`，重新构建出的 APK 即可直接覆盖已安装的旧包。

> 若换过签名密钥，则必须先卸载旧版才能安装新版，这是 Android 的限制，无法绕过。
