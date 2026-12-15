# 上游更新邮件提醒配置说明

本仓库包含两个与更新相关的 workflow：

| 文件 | 作用 | 触发方式 |
| --- | --- | --- |
| `.github/workflows/upstream-update-notify.yml` | 检查上游 `lyswhut/lx-music-mobile` 是否有新版本，有则发邮件 | 每天北京时间 09:00、21:00 自动运行，也可手动触发 |
| `.github/workflows/release.yml` | 构建 APK 并发布 Release | 推送到 `master` / `main`，也可手动触发 |

## 一、应用内更新的来源

应用内「检查更新」不再访问上游，全部指向本 fork：

- 版本信息：`src/utils/version.js` 中的 `address` 列表，读取本 fork 的 `publish/version.json`
  - `https://raw.githubusercontent.com/GOOD-Coderoo/lx-music-mobile/master/publish/version.json`
  - 以及三个 jsDelivr CDN 地址（`cdn` / `fastly` / `gcore`），依次回退
- 安装包：`https://github.com/GOOD-Coderoo/lx-music-mobile/releases/download/v<版本>/lx-music-mobile-v<版本>-<abi>.apk`

仓库归属统一由 `src/config/constant.ts` 中的 `UPDATE_REPO_OWNER`、`UPDATE_REPO_NAME`、`UPDATE_REPO_BRANCH` 三个常量控制，需要换仓库时只改这三处。

> 注意：上游与本 fork 同一版本号的 APK 签名不同。若安装包来自上游，会因签名不一致而无法覆盖安装。因此**不要**把上游的 `npm`、`gitee`、`stsky` 源加回 `address` 列表。

## 二、邮件提醒需要配置的 Secrets

打开仓库页面：**Settings → Secrets and variables → Actions → New repository secret**，逐个添加：

| Secret 名称 | 说明 | 示例 |
| --- | --- | --- |
| `MAIL_SERVER` | SMTP 服务器地址 | `smtp.qq.com` |
| `MAIL_PORT` | SMTP 端口 | `465`（SSL）或 `587`（STARTTLS） |
| `MAIL_SECURE` | 是否使用 SSL | `true` 对应 465，`false` 对应 587 |
| `MAIL_USERNAME` | SMTP 登录账号，通常是完整邮箱地址 | `yourname@qq.com` |
| `MAIL_PASSWORD` | SMTP 密码或**授权码** | 见下方说明 |
| `MAIL_FROM` | 发件人显示信息 | `LX 更新提醒 <yourname@qq.com>` |
| `MAIL_TO` | 收件人，多个用英文逗号分隔 | `you@example.com` |

### 关于邮箱授权码

QQ 邮箱、163 邮箱等**不能直接使用登录密码**，必须使用「授权码」：

- QQ 邮箱：设置 → 账户 → 开启「IMAP/SMTP 服务」→ 生成授权码
- 163 邮箱：设置 → POP3/SMTP/IMAP → 开启服务 → 设置客户端授权密码

### 常用服务商参数

| 邮箱 | MAIL_SERVER | MAIL_PORT | MAIL_SECURE |
| --- | --- | --- | --- |
| QQ 邮箱 | `smtp.qq.com` | `465` | `true` |
| 163 邮箱 | `smtp.163.com` | `465` | `true` |
| Gmail | `smtp.gmail.com` | `465` | `true` |
| Outlook | `smtp.office365.com` | `587` | `false` |

## 三、如何验证配置是否生效

1. 添加完上述 secrets 后，打开 **Actions → 上游更新提醒 → Run workflow** 手动触发一次。
2. 查看运行日志：
   - 「校验邮件 secrets」通过，说明 7 个 secrets 都已配置。
   - 「对比上游与本仓库版本」会打印上游与本仓库的版本号。
   - 若当前上游版本未超过本仓库版本，会走到「无更新」步骤，此时**不会**发邮件，属正常现象。
3. 想强制验证邮件通道是否可用，可临时把本仓库的 Release 版本看低：上游当前版本必须高于本仓库最新 Release 版本才会触发发信。

## 四、去重机制

同一个上游版本只提醒一次，避免每天两次重复轰炸邮箱。

实现方式：以 `upstream-notified-<上游版本号>` 作为 `actions/cache` 的 key。首次发信后写入标记文件并存入缓存；之后同一版本命中缓存即跳过发信。

- 不向仓库写任何文件，因此不会产生 bot 提交、也不会让你本地仓库与远端分叉。
- 缓存被 GitHub 清理时，最多对同一版本多提醒一次，不影响正确性。

## 五、版本号不变时如何重新出包

需求是「版本号不变，但要能覆盖安装旧的」。`release.yml` 已处理：

1. `Remove existing release and tag` 步骤先删除已存在的同名 Release 与 tag（`gh release delete --cleanup-tag`）。
   若 Release 不存在但残留 tag，也会单独删除。
2. `Release` 步骤重新创建同名 tag 与 Release，并显式设置 `overwrite_files: true`，确保同名资产被替换。

覆盖安装的前提（这两点必须同时满足）：

- **签名一致**：使用同一个 keystore 签名。当前构建优先使用 `KEYSTORE_STORE_FILE_BASE64` secret，未配置时回退到仓库内 `android/app/debug.keystore`。
- **versionCode 不降低**：`versionCode` 来自 `package.json` 的 `versionCode` 字段（当前为 `81`），只要不减小，系统就允许覆盖安装。

因此「版本号不变」指 `package.json` 的 `version` 保持 `1.9.4`，`versionCode` 保持 `81`，重新构建出的 APK 即可直接覆盖已安装的旧包。

> 若换过签名密钥，则必须先卸载旧版才能安装新版，这是 Android 的限制，无法绕过。
