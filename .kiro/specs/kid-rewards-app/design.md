# Design Document

## Overview

小朋友奖惩管理手机应用首版使用 Expo + React Native 构建 iOS / Android App，使用腾讯云 CloudBase 承载邀请码登录、云函数和文档型数据库。系统按 `familyId` 做数据隔离，当前只管理一个小朋友，但核心模型保留 `childId`、`assetTypeId`、家庭成员和仓储边界，方便后续扩展多小朋友、多资产、多家长共管、MySQL、非 Serverless 后端和鸿蒙。

设计目标：事件日志是事实来源，余额是缓存；奖励增加余额，惩罚允许扣成负数，消费不允许扣成负数，错误记录通过反向修正事件处理。

## Architecture

```mermaid
flowchart TD
  App[Expo React Native App] --> ApiClient[API Client]
  App --> Domain[Client Domain Helpers]
  ApiClient --> CloudFunctions[CloudBase Cloud Functions]
  CloudFunctions --> Services[Domain Services]
  Services --> Repositories[Repository Interfaces]
  Repositories --> CloudBaseDb[CloudBase Database]
```

### Layer Responsibilities

- **App 层**: 页面、导航、表单、图表、登录状态展示。
- **API 层**: 封装 CloudBase 云函数调用，页面不直接访问数据库。
- **Domain 层**: 事件类型、余额规则、消费校验、修正事件规则。
- **Service 层**: 编排登录、家庭初始化、配置管理、事件记账、余额更新、统计查询。
- **Repository 层**: 隔离 CloudBase DB SDK，后续迁移 MySQL 或 HTTP 后端时替换实现。

## Technology Choices

- **App**: Expo + React Native。
- **Navigation**: React Navigation。
- **Charts**: 移动端可用的 React Native 图表库，首版只需要折线图和柱状/摘要能力。
- **Backend**: Tencent CloudBase 云函数。
- **Database**: CloudBase 文档型数据库。
- **Auth**: 邀请码登录，CloudBase 侧维护用户身份和家庭绑定。
- **Platforms**: 当前发布 iOS / Android；鸿蒙只保留模型和接口扩展能力。

## Data Model

### users

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | string | 用户 ID |
| openId | string | 登录身份标识，邀请码登录使用内部身份标识 |
| nickname | string | 用户设置昵称或默认昵称 |
| avatarUrl | string | 头像 |
| defaultFamilyId | string | 默认家庭 ID |
| createdAt | Date | 创建时间 |
| updatedAt | Date | 更新时间 |

### families

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | string | 家庭 ID |
| name | string | 家庭名称 |
| createdBy | string | 创建用户 ID |
| createdAt | Date | 创建时间 |
| updatedAt | Date | 更新时间 |

### family_members

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | string | 成员关系 ID |
| familyId | string | 家庭 ID |
| userId | string | 用户 ID |
| role | `admin` | 首版仅管理员 |
| status | `active` / `disabled` | 成员状态 |
| createdAt | Date | 创建时间 |

### invite_codes

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | string | 邀请码记录 ID |
| familyId | string | 所属家庭 ID |
| codeHash | string | 邀请码 hash，不存明文 |
| role | `admin` / `member` | 加入家庭后的角色，MVP 默认 `member` |
| status | `active` / `disabled` | 邀请码状态 |
| expiresAt | Date | 过期时间 |
| maxUses | number | 最大使用次数 |
| usedCount | number | 已使用次数 |
| createdBy | string | 创建人用户 ID |
| createdAt | Date | 创建时间 |
| updatedAt | Date | 更新时间 |

### children

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | string | 小朋友 ID |
| familyId | string | 家庭 ID |
| name | string | 姓名 |
| avatar | string | 头像或颜色 |
| status | `active` / `disabled` | 状态 |
| createdAt | Date | 创建时间 |
| updatedAt | Date | 更新时间 |

### asset_types

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | string | 资产 ID |
| familyId | string | 家庭 ID |
| code | string | 资产编码，同一家庭唯一 |
| name | string | 资产名称 |
| icon | string | 展示图标 |
| sortOrder | number | 排序 |
| status | `active` / `disabled` | 状态 |
| createdAt | Date | 创建时间 |
| updatedAt | Date | 更新时间 |

### reason_codes

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | string | 原因 ID |
| familyId | string | 家庭 ID |
| assetTypeId | string | 适用资产 ID |
| eventType | `reward` / `penalty` / `consume` | 事件类型 |
| name | string | 原因名称 |
| defaultAmount | number | 默认数量，默认 1 |
| sortOrder | number | 排序 |
| status | `active` / `disabled` | 状态 |
| createdAt | Date | 创建时间 |
| updatedAt | Date | 更新时间 |

### events

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | string | 事件 ID |
| familyId | string | 家庭 ID |
| childId | string | 小朋友 ID |
| assetTypeId | string | 资产 ID |
| assetSnapshot | object | 资产名称、编码、图标快照 |
| eventType | `reward` / `penalty` / `consume` / `adjustment` | 事件类型 |
| direction | `increase` / `decrease` | 余额方向 |
| amount | number | 正数数量 |
| reasonCodeId | string | 原因 ID |
| reasonSnapshot | object | 原因名称、类型快照 |
| note | string | 备注 |
| relatedEventId | string | 修正事件关联的原事件 ID |
| createdBy | string | 创建用户 ID |
| createdAt | Date | 创建时间 |

### balances

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | string | 余额 ID |
| familyId | string | 家庭 ID |
| childId | string | 小朋友 ID |
| assetTypeId | string | 资产 ID |
| balance | number | 当前余额，可为负数 |
| updatedAt | Date | 更新时间 |

唯一约束：`familyId + childId + assetTypeId`。

## Business Rules

### Event Delta

| 事件类型 | direction | delta | 允许负余额 |
| --- | --- | --- | --- |
| reward | increase | `+amount` | 是 |
| penalty | decrease | `-amount` | 是 |
| consume | decrease | `-amount` | 否 |
| adjustment | increase/decrease | 由原事件反向决定 | 视 direction 决定 |

### Validation

- `amount` 必须大于 0。
- `reward` 保存前不校验余额下限。
- `penalty` 保存前不校验余额下限。
- `consume` 保存前必须校验当前余额 `>= amount`。
- `adjustment` 必须关联 `relatedEventId`，且备注必填。
- 原始事件不删除、不直接修改。
- 所有读写必须校验当前用户属于目标 `familyId`。

### Balance Consistency

新增事件时，云函数在同一业务流程中完成：

1. 校验用户家庭权限。
2. 校验小朋友、资产、原因属于同一 `familyId`。
3. 读取当前余额。
4. 执行业务规则校验。
5. 写入事件日志。
6. 更新余额缓存。

若任一步失败，不更新余额。CloudBase 无法满足强事务时，应使用幂等事件 ID 和重算能力降低不一致风险。

## Cloud Functions

### auth.loginWithInviteCode

- 入参：`inviteCode`、可选 `displayName`。
- 出参：用户资料、默认家庭 ID、是否需要初始化家庭。
- 职责：校验邀请码、用户创建、家庭成员绑定、会话状态返回。

### family.createFamily

- 入参：`name`。
- 出参：`familyId`。
- 职责：创建家庭、绑定当前用户为管理员、初始化默认资产和原因。

### family.getCurrentContext

- 入参：无。
- 出参：当前用户、家庭、小朋友、资产摘要。
- 职责：App 启动后恢复上下文。

### children.saveChild

- 入参：`familyId`、`name`、`avatar`、`status`。
- 出参：小朋友资料。
- 职责：创建或更新当前家庭的小朋友档案。

### assets.listAssets / assets.saveAsset

- 入参：资产筛选或资产表单。
- 出参：资产列表或资产详情。
- 职责：资产类型管理。

### reasons.listReasons / reasons.saveReason

- 入参：原因筛选或原因表单。
- 出参：原因列表或原因详情。
- 职责：原因枚举管理。

### events.createEvent

- 入参：`familyId`、`childId`、`assetTypeId`、`eventType`、`reasonCodeId`、`amount`、`note`。
- 出参：事件详情、最新余额。
- 职责：奖励、惩罚、消费记账。

### events.createAdjustment

- 入参：`familyId`、`relatedEventId`、`amount`、`note`。
- 出参：修正事件详情、最新余额。
- 职责：基于原事件新增反向修正事件。

### events.listEvents

- 入参：`familyId`、`childId`、`assetTypeId`、`eventType`、`startDate`、`endDate`、分页参数。
- 出参：事件列表、分页信息。
- 职责：日志筛选和倒序展示。

### balances.getSummary

- 入参：`familyId`、`childId`。
- 出参：各资产当前余额、今日奖励/惩罚/消费/修正摘要。
- 职责：首页摘要。

### stats.getTrend

- 入参：`familyId`、`childId`、`assetTypeId`、`startDate`、`endDate`。
- 出参：按日期聚合的余额趋势和收支统计。
- 职责：趋势页图表数据，时间范围最大 3 个月。

### balances.rebuildBalance

- 入参：`familyId`、`childId`、`assetTypeId`。
- 出参：重算后的余额。
- 职责：从事件日志重算余额缓存。

## App Screens

### LoginScreen

- 未登录时展示邀请码输入框、可选昵称输入框和进入家庭按钮。
- 登录成功后进入初始化流程或首页。
- 登录失败时展示表单内联错误。

### OnboardingScreen

- 创建家庭。
- 创建或确认默认小朋友。
- 初始化默认资产“星星”和默认原因。

### HomeScreen

- 展示当前小朋友和资产余额。
- 展示今日奖励、惩罚、消费、修正摘要。
- 提供奖励、惩罚、消费快捷入口。

### EntryScreen

- Segment 切换奖励、惩罚、消费。
- 选择资产、原因、数量、备注。
- 根据原因带出默认数量。
- 消费模式展示当前余额并做前置提示。

### LogsScreen

- 按事件类型、资产、日期范围筛选。
- 默认创建时间倒序。
- 展示原因快照、资产快照、备注、修正标识。
- 从日志项进入新增修正。

### TrendScreen

- 选择资产和时间范围。
- 默认近 7 天，最大 3 个月。
- 展示余额折线趋势和收支统计。

### SettingsScreen

- 小朋友档案。
- 资产类型管理。
- 原因枚举管理。
- 家庭信息展示。

## API Client Design

App 侧只调用 API client：

```ts
export interface ApiClient {
  loginWithWechat(): Promise<LoginResult>;
  getCurrentContext(): Promise<AppContext>;
  createFamily(input: CreateFamilyInput): Promise<Family>;
  saveChild(input: SaveChildInput): Promise<Child>;
  listAssets(familyId: string): Promise<AssetType[]>;
  saveAsset(input: SaveAssetInput): Promise<AssetType>;
  listReasons(input: ListReasonsInput): Promise<ReasonCode[]>;
  saveReason(input: SaveReasonInput): Promise<ReasonCode>;
  createEvent(input: CreateEventInput): Promise<CreateEventResult>;
  createAdjustment(input: CreateAdjustmentInput): Promise<CreateEventResult>;
  listEvents(input: ListEventsInput): Promise<PagedResult<EventLog>>;
  getBalanceSummary(input: BalanceSummaryInput): Promise<BalanceSummary>;
  getTrend(input: TrendInput): Promise<TrendResult>;
}
```

页面不导入 CloudBase SDK。CloudBase SDK 只允许存在于 API client 或云函数仓储实现中。

## Repository Design

云函数内通过 repository 接口读写数据：

```ts
export interface EventRepository {
  create(event: EventLog): Promise<EventLog>;
  list(query: EventQuery): Promise<PagedResult<EventLog>>;
  findById(familyId: string, eventId: string): Promise<EventLog | null>;
}

export interface BalanceRepository {
  get(familyId: string, childId: string, assetTypeId: string): Promise<Balance | null>;
  upsert(input: UpsertBalanceInput): Promise<Balance>;
}
```

CloudBase 实现负责集合名称、查询语法、权限条件。Domain service 不依赖 CloudBase 返回结构。

## Error Handling

- 表单校验使用移动端表单内联提示，不用全局 toast 替代必填/格式校验。
- 云函数返回明确错误码：`UNAUTHENTICATED`、`FORBIDDEN`、`VALIDATION_ERROR`、`INSUFFICIENT_BALANCE`、`NOT_FOUND`。
- 邀请码登录返回明确错误码：`INVITE_CODE_REQUIRED`、`INVITE_CODE_INVALID`、`INVITE_CODE_EXPIRED`、`INVITE_CODE_DISABLED`、`INVITE_CODE_LIMIT_REACHED`。
- 消费余额不足使用 `INSUFFICIENT_BALANCE`，App 在数量字段或余额提示区展示。
- 登录失败允许重试。
- 查询空数据展示空状态，不展示错误。

## Security

- 所有云函数从登录会话获取 `userId`，不信任客户端传入用户 ID。
- 所有业务数据读写必须校验用户属于 `familyId`。
- 客户端传入的 `familyId`、`childId`、`assetTypeId`、`reasonCodeId` 必须在服务端验证同属一个家庭。
- 页面层不直接访问数据库。
- 云函数不返回其他家庭数据。
- 邀请码只存 `codeHash`，不存明文。
- 前端不能通过请求体指定登录目标家庭；目标家庭只能来自服务端邀请码记录。

## Testing Strategy

### Unit Tests

- 事件 delta 计算。
- 消费余额不足校验。
- 惩罚允许负余额。
- 修正事件方向计算。
- 趋势数据聚合。

### Service Tests

- 创建家庭后生成成员关系、默认资产、默认原因。
- 新增奖励后事件和余额一致。
- 新增惩罚后余额可为负数。
- 新增消费余额不足时不写事件、不改余额。
- 新增修正事件后原事件保留、余额更新。

### App Tests

- 未登录展示登录页。
- 已登录无家庭进入初始化。
- 首页展示余额摘要。
- 记一笔表单按事件类型过滤原因。
- 日志筛选按时间、资产、类型生效。
- 趋势页默认近 7 天。

## Migration Path

- 从 CloudBase 到 MySQL：替换 repository 实现，保留 service 和 domain 规则。
- 从 Serverless 到非 Serverless：将云函数 handler 改为 HTTP controller，保留 API contract。
- 从 iOS / Android 到鸿蒙：复用 CloudBase API、数据模型、业务规则；新增鸿蒙 UI 适配层。

## Non-Goals

- 首版不实现鸿蒙构建和发布。
- 首版不实现多家长邀请流程。
- 首版不实现多小朋友 UI 切换。
- 首版不实现应用商店上架流程。
- 首版不物理删除事件日志。
