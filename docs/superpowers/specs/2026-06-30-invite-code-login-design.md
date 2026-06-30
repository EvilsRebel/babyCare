# 邀请码登录设计

## 背景

首版 App 改为内部家庭使用，不接微信开放平台登录。原因是微信移动应用登录需要微信开放平台移动应用、官网/隐私政策、iOS/Android 原生配置和审核资料；当前项目不上架应用市场，也没有官网。

已确认 CloudBase 环境 ID：`kid-rewards-d4g5obllt044b249a`。

## 目标

用 CloudBase 云函数实现邀请码登录，让家庭成员通过邀请码进入家庭，并继续复用现有家庭隔离、初始化流程、业务云函数权限检查。

## 非目标

- 不实现真实微信登录。
- 不接 `expo-wechat`。
- 不实现公开注册。
- 不实现 App Store、应用市场发布准备。
- MVP 不做管理员生成邀请码 UI；邀请码可先由后台脚本或 CloudBase 控制台创建。

## 方案

采用“家庭邀请码登录”。登录页输入邀请码和可选昵称，调用 `auth.loginWithInviteCode`。服务端校验邀请码后创建或更新内部用户，并将用户绑定到邀请码所属家庭。

不采用微信登录，因为需要开放平台审核和原生配置。不采用纯本地 mock 登录，因为无法验证真实家庭隔离和权限链路。

## 前端设计

### LoginScreen

登录页从“微信登录”改为“邀请码登录”。

字段：

- 邀请码：必填。
- 昵称：可选；为空时服务端使用默认昵称。

操作：

- 主按钮文案：`进入家庭`。
- 提交时展示 loading。
- 云函数返回错误时，在表单内展示错误，不使用 toast。

错误文案：

- `INVITE_CODE_REQUIRED`：请输入邀请码。
- `INVITE_CODE_INVALID`：邀请码不存在。
- `INVITE_CODE_EXPIRED`：邀请码已过期。
- `INVITE_CODE_DISABLED`：邀请码已停用。
- `INVITE_CODE_LIMIT_REACHED`：邀请码使用次数已满。
- 其他错误：登录失败，请稍后重试。

### API client

`ApiClient` 增加邀请码登录方法：

```ts
loginWithInviteCode(input: LoginWithInviteCodeInput): Promise<LoginWithInviteCodeResult>;
```

`LoginScreen` 只通过 `ApiClient` 调用云函数，不直接访问 CloudBase SDK 或数据库。

## API 契约

### LoginWithInviteCodeInput

```ts
interface LoginWithInviteCodeInput {
  /** 邀请码明文 */
  inviteCode: string;
  /** 用户展示昵称 */
  displayName?: string;
}
```

### LoginWithInviteCodeResult

沿用现有登录返回语义：

```ts
interface LoginWithInviteCodeResult {
  /** 当前登录用户 */
  user: User;
  /** 默认家庭；没有家庭时为空 */
  defaultFamily: Family | null;
  /** 是否需要进入初始化流程 */
  needsOnboarding: boolean;
}
```

云函数名：`auth.loginWithInviteCode`。

后续如果恢复微信登录，可保留 `auth.loginWithWechat` 作为扩展，不作为 MVP 主路径。

## 数据模型

新增集合：`invite_codes`。

字段：

- `id`: 邀请码记录 ID。
- `familyId`: 邀请码所属家庭 ID。
- `codeHash`: 邀请码 hash，不存明文。
- `role`: 加入家庭后的角色，MVP 默认 `member`。
- `status`: `active` 或 `disabled`。
- `expiresAt`: 过期时间。
- `maxUses`: 最大使用次数。
- `usedCount`: 已使用次数。
- `createdBy`: 创建人用户 ID。
- `createdAt`: 创建时间。
- `updatedAt`: 更新时间。

邀请码明文只在创建时展示一次。MVP 可先手动生成明文，计算 hash 后写入 CloudBase。

## 服务端流程

`auth.loginWithInviteCode` 处理流程：

1. 校验 `inviteCode` 非空。
2. 标准化邀请码：trim，统一大小写。
3. 计算 `codeHash`。
4. 查询 `invite_codes`。
5. 校验记录存在。
6. 校验 `status === 'active'`。
7. 校验 `expiresAt` 未过期。
8. 校验 `usedCount < maxUses`。
9. 使用 CloudBase 会话身份或服务端生成的内部用户标识创建/更新 `users`。
10. 按邀请码记录的 `familyId` 创建或更新 `family_members`。
11. 递增 `usedCount`。
12. 返回 `user`、`defaultFamily`、`needsOnboarding`。

前端不能通过请求体指定 `familyId`。登录目标家庭只能来自服务端邀请码记录。

## 权限与安全

- 邀请码只存 `codeHash`，不存明文。
- 邀请码必须可停用。
- 邀请码必须可过期。
- 邀请码必须限制使用次数。
- 服务端不信任前端传入的用户 ID 或家庭 ID。
- 后续业务云函数继续使用现有 `assertFamilyMember` 检查 `familyId` 成员权限。
- 所有业务数据仍按 `familyId` 隔离。

## 路由行为

登录成功后沿用现有路由语义：

- 未登录：进入登录页。
- 已登录但没有家庭或没有小朋友档案：进入初始化流程。
- 已登录且已有家庭和小朋友档案：进入首页。

## 发布前置文档调整

`.kiro/specs/kid-rewards-app/release-prep.md` 需要调整：

- CloudBase envId 使用 `kid-rewards-d4g5obllt044b249a`。
- 微信登录配置改为后续可选项。
- 新增邀请码准备事项：创建 `invite_codes` 集合，准备首个家庭的邀请码记录。

## 测试设计

服务端测试：

- 邀请码有效时创建/更新用户并绑定家庭成员。
- 空邀请码返回 `INVITE_CODE_REQUIRED`。
- 不存在的邀请码返回 `INVITE_CODE_INVALID`。
- 已停用邀请码返回 `INVITE_CODE_DISABLED`。
- 已过期邀请码返回 `INVITE_CODE_EXPIRED`。
- 使用次数已满返回 `INVITE_CODE_LIMIT_REACHED`。
- 请求体中不允许用 `familyId` 覆盖邀请码所属家庭。

前端测试：

- 登录页展示邀请码输入和进入家庭按钮。
- 未输入邀请码时展示表单内联错误。
- 提交时调用 `apiClient.loginWithInviteCode`。
- 登录成功后触发现有登录成功路由逻辑。
- 云函数错误映射为表单内联文案。

类型检查：

- `LoginWithInviteCodeInput` 和 `LoginWithInviteCodeResult` 字段必须完整。
- `ApiClient` fake/mock 需要补齐 `loginWithInviteCode`。

## 实现边界

只改登录相关类型、API、服务端 auth、登录页、发布前置文档和对应测试。不重构事件、余额、趋势、设置等业务模块。