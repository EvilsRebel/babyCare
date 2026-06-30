# 发布前置事项

## 腾讯云账号

- 准备可用于腾讯云 CloudBase 的腾讯云账号。
- 确认账号已完成必要实名与费用设置。
- 确认可创建和管理 CloudBase 环境、云函数、数据库与登录能力。

## CloudBase 环境

- 创建首版使用的 CloudBase 环境。
- 记录环境 ID，用于 App API client 与云函数部署配置。
- 当前 CloudBase 环境 ID：`kid-rewards-d4g5obllt044b249a`。
- 创建云函数：`auth.loginWithInviteCode`、`family.getCurrentContext`、`family.createFamily`、`children.saveChild`、`assets.listAssets`、`assets.saveAsset`、`reasons.listReasons`、`reasons.saveReason`、`events.createEvent`、`events.createAdjustment`、`events.listEvents`、`balances.getSummary`、`balances.rebuildBalance`、`stats.getTrend`。
- 准备数据库集合：`users`、`families`、`family_members`、`invite_codes`、`children`、`asset_types`、`reason_codes`、`event_logs`、`balances`。
- 确认云函数中用户身份来自 CloudBase 会话，不来自请求体。
- 确认所有业务查询和写入包含 `familyId` 范围。

## 邀请码登录配置

- 创建 `invite_codes` 集合。
- 为首个家庭准备至少一个邀请码记录。
- 邀请码记录只保存 `codeHash`，不保存明文。
- 邀请码记录包含 `familyId`、`role`、`status`、`expiresAt`、`maxUses`、`usedCount`、`createdBy`、`createdAt`、`updatedAt`。
- 将 App 登录页接入 `auth.loginWithInviteCode` 云函数。
- 首次使用有效邀请码后创建或更新用户资料，并绑定邀请码所属家庭。

## 微信登录说明

- 当前 MVP 不接微信开放平台登录。
- 后续如需真实微信快捷登录，再准备微信开放平台移动应用、AppID、AppSecret、iOS Bundle ID、Android 包名/签名、Universal Link、官网、隐私政策和审核资料。

## 本地开发和真机预览

- 安装 Node.js。
- 安装项目包管理器依赖，当前项目使用 npm。
- 安装依赖：`npm install`。
- 启动 Expo：`npm start`。
- 使用 Expo Go 或开发构建在 iOS / Android 真机预览。
- 如需模拟器验证，准备 Xcode iOS Simulator 和 Android Studio Emulator。

## Apple Developer Program

- 仅本地开发、模拟器或 Expo Go 预览时，不需要 Apple Developer Program。
- 需要 TestFlight、Ad Hoc 分发或 App Store 上架时，需要 Apple Developer Program。

## 不公开上架说明

- 如果只给家庭内部使用，并通过 Expo Go、开发构建或私下安装验证，不需要准备 App Store 或应用市场上架资料。
- 如果后续公开发布到 App Store 或 Android 应用市场，再准备应用图标、截图、隐私政策、应用描述、审核资料和合规信息。
