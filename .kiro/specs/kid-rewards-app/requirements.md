# Requirements Document

## Introduction

小朋友奖惩管理手机应用用于记录奖励、惩罚、消费、余额、日志和趋势。当前版本面向 iOS / Android 手机应用，使用 Expo + React Native 开发；后端首版使用腾讯云 CloudBase，包含邀请码登录、云函数和文档型数据库。系统按 `familyId` 隔离家庭数据，当前先维护一个小朋友档案，同时预留多小朋友、多资产、多家长共管、MySQL 迁移、非 Serverless 后端和鸿蒙扩展能力。

## Glossary

- **用户**: 使用应用的家长账号，首版通过邀请码登录。
- **家庭**: 数据隔离单位，用 `familyId` 标识。
- **家庭成员**: 用户与家庭的关系，首版至少支持管理员角色。
- **小朋友**: 被管理奖惩积分的对象。
- **资产**: 用于计数的奖励单位，例如星星、小红花。
- **奖励**: 增加某类资产余额的事件。
- **惩罚**: 扣减某类资产余额的事件，允许余额变为负数。
- **消费**: 使用某类资产进行兑换的事件，不允许余额变为负数。
- **修正事件**: 用于纠正错误记录的反向事件，不删除、不修改原始事件。
- **原因枚举**: 预设的奖励、惩罚、消费原因或项目。
- **备注**: 对单次事件的自由文本补充说明。
- **事件日志**: 奖励、惩罚、消费、修正的不可丢失历史记录。
- **余额**: 基于事件产生的当前资产数量，可用缓存表保存以提升查询效率。
- **CloudBase**: 腾讯云云开发服务，包含云函数与文档型数据库。

## Requirements

### Requirement 1: 支持邀请码登录

**需求来源：** 用户确认首版内部使用，改为 CloudBase 邀请码登录

#### User Story

作为家长，我需要通过家庭邀请码进入应用，以便系统识别我的家庭数据并保护数据隔离。

#### UI Description

**布局：** 登录页居中展示应用名称、说明文案、邀请码输入框、可选昵称输入框和进入家庭按钮。

<table>
<thead>
<tr><th>字段名</th><th>组件类型</th><th>数据来源</th><th>必填</th><th>校验/备注</th></tr>
</thead>
<tbody>
<tr><td>应用名称</td><td>Text</td><td>静态文案</td><td>是</td><td>展示产品用途</td></tr>
<tr><td>邀请码</td><td>TextInput</td><td>用户输入</td><td>是</td><td>不能为空；服务端校验有效、启用、未过期、未超次数</td></tr>
<tr><td>昵称</td><td>TextInput</td><td>用户输入</td><td>否</td><td>为空时服务端使用默认昵称</td></tr>
<tr><td>进入家庭</td><td>Button</td><td>CloudBase 云函数</td><td>是</td><td>未登录时展示</td></tr>
<tr><td>登录状态</td><td>Loading / Error Text</td><td>登录流程</td><td>否</td><td>展示登录中或失败原因</td></tr>
</tbody>
</table>

**交互：**

- 未登录用户打开应用时进入登录页。
- 用户输入邀请码后，系统调用 `auth.loginWithInviteCode` 完成校验和会话初始化。
- 登录成功后，系统进入家庭初始化或首页。
- 登录失败时，系统用表单内联错误展示原因，并允许用户重新提交。

#### Acceptance Criteria

1. WHEN 用户首次打开应用且未登录 THEN 系统 SHALL 展示邀请码登录入口。
2. WHEN 用户提交有效邀请码 THEN 系统 SHALL 创建或更新用户资料并绑定邀请码所属家庭。
3. WHEN 用户登录成功且已有家庭 THEN 系统 SHALL 进入首页。
4. WHEN 用户登录成功但缺少初始化数据 THEN 系统 SHALL 进入家庭初始化流程。
5. WHEN 用户退出登录或会话失效 THEN 系统 SHALL 返回登录页。
6. WHEN 用户提交无效、停用、过期或超次数的邀请码 THEN 系统 SHALL 展示对应表单内联错误。

### Requirement 2: 支持家庭数据隔离

**需求来源：** 用户确认按 `familyId` 隔离数据

#### User Story

作为家长，我需要家庭之间的数据互相隔离，以便只查看和管理自己家庭的小朋友、资产、原因和事件。

#### UI Description

**布局：** 首次登录后的家庭初始化页，后续在设置页展示家庭信息。

<table>
<thead>
<tr><th>字段名</th><th>组件类型</th><th>数据来源</th><th>必填</th><th>校验/备注</th></tr>
</thead>
<tbody>
<tr><td>家庭名称</td><td>Input</td><td>用户输入</td><td>是</td><td>不能为空</td></tr>
<tr><td>当前成员</td><td>Text / List</td><td>家庭成员数据</td><td>是</td><td>首版展示当前登录家长</td></tr>
<tr><td>角色</td><td>Tag</td><td>家庭成员数据</td><td>是</td><td>首版默认为管理员</td></tr>
</tbody>
</table>

**交互：**

- 首次登录且没有家庭时，用户创建一个家庭。
- 创建家庭后，当前用户成为家庭管理员。
- 所有小朋友、资产、原因、事件、余额、统计查询都必须带 `familyId`。
- 首版不实现邀请其他家长，但数据模型预留家庭成员关系。

#### Acceptance Criteria

1. WHEN 用户创建家庭 THEN 系统 SHALL 保存家庭资料并生成 `familyId`。
2. WHEN 家庭创建成功 THEN 系统 SHALL 将当前用户绑定为该家庭管理员。
3. WHEN 系统读写业务数据 THEN 系统 SHALL 使用当前用户所属 `familyId` 作为数据范围。
4. WHEN 用户访问不属于自己家庭的数据 THEN 系统 SHALL 拒绝访问。
5. WHEN 后续增加多家长共管 THEN 系统 SHALL 可复用家庭成员关系模型。

### Requirement 3: 支持单个小朋友档案并预留多小朋友扩展

**需求来源：** 用户要求当前一个小朋友，预留多小朋友

#### User Story

作为家长，我需要当前先维护一个小朋友档案，同时数据结构预留扩展为多个小朋友的能力，以便后续不重构核心模型。

#### UI Description

**布局：** 设置页中的小朋友档案配置区。

<table>
<thead>
<tr><th>字段名</th><th>组件类型</th><th>数据来源</th><th>必填</th><th>校验/备注</th></tr>
</thead>
<tbody>
<tr><td>姓名</td><td>Input</td><td>用户输入</td><td>是</td><td>不能为空</td></tr>
<tr><td>头像/颜色</td><td>Avatar / Color Picker</td><td>用户选择</td><td>否</td><td>用于展示</td></tr>
<tr><td>状态</td><td>Switch</td><td>用户选择</td><td>是</td><td>当前版本默认启用</td></tr>
</tbody>
</table>

**交互：**

- 当前版本只展示和维护一个小朋友档案。
- 新增奖励、惩罚、消费、修正时默认使用当前小朋友。
- 数据模型应包含 `childId`，为后续多个小朋友扩展预留。

#### Acceptance Criteria

1. WHEN 用户配置小朋友姓名且姓名有效 THEN 系统 SHALL 保存小朋友档案。
2. WHEN 用户进入首页 THEN 系统 SHALL 展示当前小朋友的余额摘要。
3. WHEN 系统保存事件、余额和统计数据 THEN 系统 SHALL 关联 `familyId` 和 `childId`。
4. WHEN 当前家庭没有小朋友档案 THEN 系统 SHALL 引导用户创建小朋友档案。

### Requirement 4: 支持多种资产类型

**需求来源：** 用户要求预留星星、小红花等资产

#### User Story

作为家长，我需要用星星、小红花等不同资产记录奖惩，以便后续扩展不同奖励体系。

#### UI Description

**布局：** 设置页中的资产类型管理区 + 记账表单中的资产选择控件。

<table>
<thead>
<tr><th>字段名</th><th>组件类型</th><th>数据来源</th><th>必填</th><th>校验/备注</th></tr>
</thead>
<tbody>
<tr><td>资产名称</td><td>Input</td><td>用户输入</td><td>是</td><td>例如星星、小红花</td></tr>
<tr><td>资产编码</td><td>Input</td><td>用户输入/系统生成</td><td>是</td><td>同一家庭内唯一</td></tr>
<tr><td>图标</td><td>Icon Picker</td><td>用户选择</td><td>否</td><td>用于页面展示</td></tr>
<tr><td>排序</td><td>Number Input</td><td>用户输入</td><td>否</td><td>用于列表展示</td></tr>
<tr><td>状态</td><td>Switch</td><td>用户选择</td><td>是</td><td>启用/停用</td></tr>
</tbody>
</table>

**交互：**

- 系统初始化默认资产“星星”。
- 用户可以启用多种资产类型。
- 新增奖励、惩罚、消费、修正时必须选择资产类型。
- 停用资产类型后，历史日志仍可查看。

#### Acceptance Criteria

1. WHEN 用户新增资产类型 THEN 系统 SHALL 保存资产名称、编码、图标、排序和状态。
2. WHEN 用户新增事件 THEN 系统 SHALL 要求选择一个启用的资产类型。
3. WHEN 用户查看历史日志 THEN 系统 SHALL 展示事件发生时的资产类型快照。
4. WHEN 资产类型被停用 THEN 系统 SHALL 不再在新增事件时默认展示该资产。
5. WHEN 家庭首次初始化 THEN 系统 SHALL 创建默认资产“星星”。

### Requirement 5: 支持原因枚举和备注

**需求来源：** 用户要求原因枚举和自由备注

#### User Story

作为家长，我需要把奖励、惩罚、消费原因配置成枚举，同时保留备注，以便快速记录且保留具体说明。

#### UI Description

**布局：** 设置页中的原因枚举管理区 + 记账表单中的原因选择和备注输入。

<table>
<thead>
<tr><th>字段名</th><th>组件类型</th><th>数据来源</th><th>必填</th><th>校验/备注</th></tr>
</thead>
<tbody>
<tr><td>类型</td><td>Segmented Control</td><td>reward / penalty / consume</td><td>是</td><td>奖励、惩罚、消费</td></tr>
<tr><td>原因名称</td><td>Input</td><td>用户输入</td><td>是</td><td>例如主动完成作业</td></tr>
<tr><td>默认数量</td><td>Number Input</td><td>用户输入</td><td>是</td><td>默认值为 1，选择原因后带出</td></tr>
<tr><td>适用资产</td><td>Select</td><td>资产类型列表</td><td>是</td><td>例如星星</td></tr>
<tr><td>排序</td><td>Number Input</td><td>用户输入</td><td>否</td><td>用于列表展示</td></tr>
<tr><td>状态</td><td>Switch</td><td>用户选择</td><td>是</td><td>启用/停用</td></tr>
<tr><td>备注</td><td>Textarea</td><td>用户输入</td><td>否</td><td>仅单次事件记录使用</td></tr>
</tbody>
</table>

**交互：**

- 用户选择事件类型后，只展示对应类型的原因枚举。
- 用户选择原因后，系统带出默认数量；未单独配置时默认数量为 1。
- 用户可以修改本次事件数量和备注。
- 原因枚举被修改后，历史日志应保留事件发生时的原因名称快照。

#### Acceptance Criteria

1. WHEN 用户配置原因枚举 THEN 系统 SHALL 保存类型、名称、适用资产、默认数量、排序和状态。
2. WHEN 原因枚举未配置默认数量 THEN 系统 SHALL 使用默认数量 1。
3. WHEN 用户记录事件并选择原因 THEN 系统 SHALL 保存原因编码和原因名称快照。
4. WHEN 用户填写备注 THEN 系统 SHALL 将备注保存到该事件日志。
5. WHEN 原因枚举被停用 THEN 系统 SHALL 不再在新增事件时默认展示该原因。
6. WHEN 家庭首次初始化 THEN 系统 SHALL 创建可用的默认奖励、惩罚、消费原因。

### Requirement 6: 支持奖励记录

**需求来源：** 用户要求奖励增加余额

#### User Story

作为家长，我需要因为某个原因奖励小朋友一定数量的资产，以便正向激励行为。

#### UI Description

**布局：** 记一笔页面，顶部选择奖励/惩罚/消费，奖励模式下展示小朋友、资产、原因、数量、备注。

<table>
<thead>
<tr><th>字段名</th><th>组件类型</th><th>数据来源</th><th>必填</th><th>校验/备注</th></tr>
</thead>
<tbody>
<tr><td>小朋友</td><td>Hidden / Text</td><td>当前小朋友档案</td><td>是</td><td>当前版本默认使用唯一小朋友</td></tr>
<tr><td>资产类型</td><td>Select</td><td>启用资产列表</td><td>是</td><td>例如星星</td></tr>
<tr><td>奖励原因</td><td>Select</td><td>奖励原因枚举</td><td>是</td><td>按资产过滤</td></tr>
<tr><td>数量</td><td>Number Input / Stepper</td><td>默认数量或用户输入</td><td>是</td><td>必须大于 0</td></tr>
<tr><td>备注</td><td>Textarea</td><td>用户输入</td><td>否</td><td>补充说明</td></tr>
</tbody>
</table>

**交互：**

- 用户选择奖励原因后，数量自动填入默认值；未配置时默认值为 1。
- 用户提交奖励后，系统更新余额并追加事件日志。
- 提交成功后，首页余额应反映最新结果。

#### Acceptance Criteria

1. WHEN 用户提交有效奖励事件 THEN 系统 SHALL 新增奖励日志。
2. WHEN 奖励事件保存成功 THEN 系统 SHALL 将对应小朋友、对应资产余额增加指定数量。
3. WHEN 奖励数量小于等于 0 THEN 系统 SHALL 阻止提交。
4. WHEN 奖励事件保存成功 THEN 系统 SHALL 保存 `familyId`、`childId`、`assetTypeId`、原因快照、数量和备注。

### Requirement 7: 支持惩罚记录且允许负余额

**需求来源：** 用户确认惩罚可扣成负数

#### User Story

作为家长，我需要因为某个原因惩罚扣减小朋友一定数量的资产，即使余额不足也可以记录，以便体现行为后果。

#### UI Description

**布局：** 记一笔页面的惩罚模式，展示小朋友、资产、惩罚原因、数量、备注。

<table>
<thead>
<tr><th>字段名</th><th>组件类型</th><th>数据来源</th><th>必填</th><th>校验/备注</th></tr>
</thead>
<tbody>
<tr><td>小朋友</td><td>Hidden / Text</td><td>当前小朋友档案</td><td>是</td><td>当前版本默认使用唯一小朋友</td></tr>
<tr><td>资产类型</td><td>Select</td><td>启用资产列表</td><td>是</td><td>例如星星</td></tr>
<tr><td>惩罚原因</td><td>Select</td><td>惩罚原因枚举</td><td>是</td><td>按资产过滤</td></tr>
<tr><td>数量</td><td>Number Input / Stepper</td><td>默认数量或用户输入</td><td>是</td><td>必须大于 0，展示为扣减</td></tr>
<tr><td>备注</td><td>Textarea</td><td>用户输入</td><td>否</td><td>补充说明</td></tr>
</tbody>
</table>

**交互：**

- 用户提交惩罚后，系统更新余额并追加事件日志。
- 当前余额不足时，仍允许提交惩罚。
- 惩罚后余额可以小于 0。

#### Acceptance Criteria

1. WHEN 当前余额为 1 且用户提交数量为 2 的惩罚 THEN 系统 SHALL 保存事件并将余额更新为 -1。
2. WHEN 惩罚事件保存成功 THEN 系统 SHALL 将对应小朋友、对应资产余额扣减指定数量。
3. WHEN 惩罚数量小于等于 0 THEN 系统 SHALL 阻止提交。
4. WHEN 惩罚事件保存成功 THEN 系统 SHALL 保存完整事件日志。

### Requirement 8: 支持消费记录且禁止负余额

**需求来源：** 用户确认消费不可扣成负数

#### User Story

作为家长，我需要记录小朋友消费一定数量的资产，同时在余额不足时阻止消费，以便保证兑换规则有效。

#### UI Description

**布局：** 记一笔页面的消费模式，展示小朋友、资产、消费项目、数量、备注和当前余额提示。

<table>
<thead>
<tr><th>字段名</th><th>组件类型</th><th>数据来源</th><th>必填</th><th>校验/备注</th></tr>
</thead>
<tbody>
<tr><td>小朋友</td><td>Hidden / Text</td><td>当前小朋友档案</td><td>是</td><td>当前版本默认使用唯一小朋友</td></tr>
<tr><td>资产类型</td><td>Select</td><td>启用资产列表</td><td>是</td><td>例如星星</td></tr>
<tr><td>消费项目</td><td>Select</td><td>消费原因枚举</td><td>是</td><td>按资产过滤</td></tr>
<tr><td>数量</td><td>Number Input / Stepper</td><td>默认数量或用户输入</td><td>是</td><td>必须大于 0，且不能超过当前余额</td></tr>
<tr><td>当前余额</td><td>Text</td><td>余额查询</td><td>否</td><td>用于消费前提示</td></tr>
<tr><td>备注</td><td>Textarea</td><td>用户输入</td><td>否</td><td>补充说明</td></tr>
</tbody>
</table>

**交互：**

- 用户提交消费时，系统校验当前余额是否足够。
- 当前余额不足时，系统阻止提交并提示余额不足。
- 消费成功后，系统更新余额并追加事件日志。

#### Acceptance Criteria

1. WHEN 当前余额为 1 且用户提交数量为 2 的消费 THEN 系统 SHALL 阻止提交。
2. WHEN 当前余额大于等于消费数量 THEN 系统 SHALL 保存消费事件并扣减余额。
3. WHEN 消费数量小于等于 0 THEN 系统 SHALL 阻止提交。
4. WHEN 消费被拒绝 THEN 系统 SHALL 不新增事件日志且不更新余额。

### Requirement 9: 支持反向修正事件

**需求来源：** 用户确认错误记录使用反向修正事件

#### User Story

作为家长，我需要纠正错误记录，但不希望系统删除历史日志，以便保留完整变更轨迹。

#### UI Description

**布局：** 日志详情或日志列表操作区展示“新增修正”入口。

<table>
<thead>
<tr><th>字段名</th><th>组件类型</th><th>数据来源</th><th>必填</th><th>校验/备注</th></tr>
</thead>
<tbody>
<tr><td>原事件</td><td>Readonly Card</td><td>事件日志</td><td>是</td><td>展示待修正事件</td></tr>
<tr><td>修正类型</td><td>Text</td><td>系统计算</td><td>是</td><td>奖励对应扣减修正，惩罚/消费对应增加修正</td></tr>
<tr><td>修正数量</td><td>Number Input</td><td>默认原事件数量</td><td>是</td><td>必须大于 0</td></tr>
<tr><td>修正备注</td><td>Textarea</td><td>用户输入</td><td>是</td><td>说明修正原因</td></tr>
</tbody>
</table>

**交互：**

- 用户不能物理删除原事件。
- 用户不能直接修改原事件。
- 用户可以基于原事件新增一条反向修正事件。
- 修正事件应关联原事件 `relatedEventId`。

#### Acceptance Criteria

1. WHEN 用户对奖励事件发起修正 THEN 系统 SHALL 新增一条扣减余额的修正事件。
2. WHEN 用户对惩罚事件发起修正 THEN 系统 SHALL 新增一条增加余额的修正事件。
3. WHEN 用户对消费事件发起修正 THEN 系统 SHALL 新增一条增加余额的修正事件。
4. WHEN 修正事件保存成功 THEN 系统 SHALL 更新余额并保留原事件。
5. WHEN 用户查看日志 THEN 系统 SHALL 能区分原始事件和修正事件。

### Requirement 10: 支持当前余额与摘要查看

**需求来源：** 用户要求首页余额和近期摘要

#### User Story

作为家长，我需要快速查看小朋友当前资产余额和近期摘要，以便了解奖惩状态。

#### UI Description

**布局：** 首页摘要，按小朋友和资产展示余额卡片或列表。

<table>
<thead>
<tr><th>字段名</th><th>组件类型</th><th>数据来源</th><th>必填</th><th>校验/备注</th></tr>
</thead>
<tbody>
<tr><td>小朋友</td><td>Text</td><td>当前小朋友档案</td><td>是</td><td>当前版本展示唯一小朋友</td></tr>
<tr><td>资产余额</td><td>Stat Card</td><td>余额数据</td><td>是</td><td>按资产类型展示</td></tr>
<tr><td>今日奖励</td><td>Stat</td><td>事件聚合</td><td>否</td><td>按资产展示</td></tr>
<tr><td>今日惩罚</td><td>Stat</td><td>事件聚合</td><td>否</td><td>按资产展示</td></tr>
<tr><td>今日消费</td><td>Stat</td><td>事件聚合</td><td>否</td><td>按资产展示</td></tr>
</tbody>
</table>

**交互：**

- 当前版本展示唯一小朋友的余额。
- 用户可以从首页进入奖励、惩罚、消费记录入口。
- 余额应支持负数展示。

#### Acceptance Criteria

1. WHEN 用户打开首页 THEN 系统 SHALL 展示当前小朋友的余额和摘要。
2. WHEN 余额为负数 THEN 系统 SHALL 正确展示负数余额。
3. WHEN 用户新增事件成功 THEN 首页余额和摘要 SHALL 刷新为最新数据。

### Requirement 11: 支持事件日志查看

**需求来源：** 用户要求历史回溯

#### User Story

作为家长，我需要查看奖励、惩罚、消费、修正的历史日志，以便回溯每次变动原因。

#### UI Description

**布局：** 日志列表页，顶部筛选区，下方按时间倒序展示日志。

<table>
<thead>
<tr><th>字段名</th><th>组件类型</th><th>数据来源</th><th>必填</th><th>校验/备注</th></tr>
</thead>
<tbody>
<tr><td>事件类型</td><td>Segmented Control / Select</td><td>reward / penalty / consume / adjustment</td><td>否</td><td>支持全部、奖励、惩罚、消费、修正</td></tr>
<tr><td>资产类型</td><td>Select</td><td>资产列表</td><td>否</td><td>支持全部资产</td></tr>
<tr><td>日期范围</td><td>Date Range Picker</td><td>用户选择</td><td>否</td><td>按时间范围筛选</td></tr>
<tr><td>日志项</td><td>List Item</td><td>事件日志</td><td>是</td><td>展示类型、原因、数量、备注、时间</td></tr>
</tbody>
</table>

**交互：**

- 用户可以按时间范围、资产类型、奖励/惩罚/消费/修正类型筛选日志。
- 日志默认按创建时间倒序展示。
- 日志应展示原因名称快照，而不是仅展示原因编码。

#### Acceptance Criteria

1. WHEN 用户进入日志页 THEN 系统 SHALL 按时间倒序展示事件日志。
2. WHEN 用户选择时间范围、资产类型或事件类型筛选条件 THEN 系统 SHALL 展示符合条件的日志。
3. WHEN 日志存在备注 THEN 系统 SHALL 展示备注内容。
4. WHEN 日志为修正事件 THEN 系统 SHALL 展示修正标识和原事件关联信息。

### Requirement 12: 支持趋势图查看

**需求来源：** 用户确认趋势图进入首版

#### User Story

作为家长，我需要查看资产变化趋势，以便了解近期奖励、惩罚、消费变化。

#### UI Description

**布局：** 趋势页，顶部筛选区，下方展示趋势图和统计摘要。

<table>
<thead>
<tr><th>字段名</th><th>组件类型</th><th>数据来源</th><th>必填</th><th>校验/备注</th></tr>
</thead>
<tbody>
<tr><td>资产类型</td><td>Select</td><td>资产列表</td><td>是</td><td>选择查看资产</td></tr>
<tr><td>时间范围</td><td>Segmented Control / Date Range</td><td>用户选择</td><td>是</td><td>默认近 7 天，最大 3 个月</td></tr>
<tr><td>余额趋势</td><td>Line Chart</td><td>事件聚合</td><td>是</td><td>按日期展示余额变化</td></tr>
<tr><td>收支统计</td><td>Bar Chart / Summary</td><td>事件聚合</td><td>否</td><td>展示奖励、惩罚、消费、修正合计</td></tr>
</tbody>
</table>

**交互：**

- 用户可以切换资产类型和时间范围。
- 系统根据筛选条件刷新趋势图。
- 趋势图数据应与事件日志和余额一致。

#### Acceptance Criteria

1. WHEN 用户进入趋势页 THEN 系统 SHALL 展示近 7 天的余额趋势。
2. WHEN 用户选择时间范围 THEN 系统 SHALL 限制最大范围不超过 3 个月。
3. WHEN 用户切换筛选条件 THEN 系统 SHALL 重新加载趋势数据。
4. WHEN 指定时间范围内无事件 THEN 系统 SHALL 展示空状态。
5. WHEN 存在修正事件 THEN 系统 SHALL 将修正事件计入趋势和统计。

### Requirement 13: 支持余额缓存但以事件日志为事实来源

**需求来源：** 用户要求事件日志为事实来源

#### User Story

作为系统，我需要保存当前余额以提升查询效率，同时保留事件日志作为事实来源，以便兼顾性能和可追溯性。

#### Acceptance Criteria

1. WHEN 新增奖励、惩罚、消费或修正事件成功 THEN 系统 SHALL 同步更新对应小朋友、对应资产的余额。
2. WHEN 用户查询当前余额 THEN 系统 SHALL 优先读取余额数据，而不是每次遍历全部事件。
3. WHEN 余额数据与事件日志存在不一致风险 THEN 系统 SHALL 允许通过事件日志重算余额。
4. WHEN 新增事件失败 THEN 系统 SHALL 不更新余额。
5. WHEN 发生并发写入 THEN 系统 SHALL 保证事件和余额更新结果一致。

### Requirement 14: 支持 CloudBase 初始后端并预留迁移

**需求来源：** 用户要求当前 CloudBase，后续可迁移 MySQL / 非 Serverless

#### User Story

作为开发者，我需要当前可以使用腾讯云 CloudBase 云函数和文档数据库，同时预留迁移到 MySQL 或非 Serverless 后端的能力，以便后续根据成本和部署方式调整。

#### Acceptance Criteria

1. WHEN 当前版本实现后端能力 THEN 系统 SHALL 使用 CloudBase 云函数和文档型数据库。
2. WHEN 后续切换到 MySQL THEN 系统 SHALL 不要求重写核心业务规则。
3. WHEN 后续切换到非 Serverless 后端 THEN 系统 SHALL 不要求重写 App 页面逻辑。
4. WHEN 业务逻辑处理奖励、惩罚、消费和修正 THEN 系统 SHALL 不依赖具体数据库 SDK 的数据结构。
5. WHEN App 调用后端能力 THEN 系统 SHALL 通过 API 层调用云函数，不在页面中直接访问数据库。

### Requirement 15: 支持 iOS 和 Android 手机应用

**需求来源：** 用户确认当前版本支持 iOS / Android

#### User Story

作为家长，我需要在 iOS 和 Android 手机上使用该应用，以便在常用手机设备上记录和查看奖惩。

#### UI Description

**布局：** 原生移动应用结构，包含首页、记一笔、日志、趋势、设置等主要入口。

<table>
<thead>
<tr><th>字段名</th><th>组件类型</th><th>数据来源</th><th>必填</th><th>校验/备注</th></tr>
</thead>
<tbody>
<tr><td>底部导航</td><td>Tab Bar</td><td>页面路由</td><td>是</td><td>首页、记一笔、日志、趋势、设置</td></tr>
<tr><td>页面标题</td><td>Navigation Header</td><td>页面配置</td><td>是</td><td>符合移动端导航习惯</td></tr>
<tr><td>表单控件</td><td>Native Input / Picker</td><td>页面状态</td><td>是</td><td>适配触控操作</td></tr>
</tbody>
</table>

**交互：**

- 应用应适配 iOS 和 Android 的常见屏幕尺寸。
- 主要操作应适合单手触控。
- 表单输入、列表滚动、图表查看应在移动端可用。

#### Acceptance Criteria

1. WHEN 用户在 iOS 设备打开应用 THEN 系统 SHALL 提供完整核心功能。
2. WHEN 用户在 Android 设备打开应用 THEN 系统 SHALL 提供完整核心功能。
3. WHEN 用户使用小屏手机 THEN 系统 SHALL 保证主要操作控件可见且可点击。
4. WHEN 当前版本交付 THEN 系统 SHALL 不要求鸿蒙构建或发布流程。

### Requirement 16: 鸿蒙支持作为可选扩展

**需求来源：** 用户确认当前版本仅预留鸿蒙

#### User Story

作为开发者，我需要保留后续支持鸿蒙的可能，以便未来需要覆盖鸿蒙设备时降低改造成本。

#### Acceptance Criteria

1. WHEN 当前版本选择技术栈 THEN 系统 SHALL 不把核心业务逻辑绑定到仅 iOS / Android 可用的能力。
2. WHEN 后续决定支持鸿蒙 THEN 系统 SHALL 可以复用数据模型和后端接口。
3. WHEN 当前版本不发布鸿蒙 THEN 系统 SHALL 不要求实现鸿蒙构建和发布流程。
4. WHEN 编写业务规则 THEN 系统 SHALL 将平台相关能力限制在 App 适配层。

### Requirement 17: 支持前置准备清单

**需求来源：** 用户要求明确启动准备事项

#### User Story

作为开发者，我需要明确项目启动前需要准备的账号、环境和凭证，以便开始开发和部署。

#### Acceptance Criteria

1. WHEN 项目启动前 THEN 开发者 SHALL 准备腾讯云账号。
2. WHEN 使用 CloudBase THEN 开发者 SHALL 准备 CloudBase 环境、云函数权限和数据库环境。
3. WHEN 使用邀请码登录 THEN 开发者 SHALL 准备 `invite_codes` 集合和首个家庭的邀请码记录。
4. WHEN 使用 Expo / React Native THEN 开发者 SHALL 准备 Node.js、包管理器和 Expo 相关开发工具。
5. WHEN 仅在 Android 手机上私用安装 THEN 开发者 SHALL 不要求准备应用商店开发者账号。
6. WHEN 仅通过 Expo Go 在 iOS 手机上预览使用 THEN 开发者 SHALL 不要求准备 Apple Developer Program 账号。
7. WHEN 需要在 iOS 手机上安装独立 App THEN 开发者 SHALL 准备 Apple Developer Program 账号或其他可用签名分发方式。
8. WHEN 不发布到应用商店 THEN 开发者 SHALL 不要求准备 App Store 或应用市场上架资料。

## Requirement Sources

- Requirement 1: 用户确认首版内部使用，改为 CloudBase 邀请码登录
- Requirement 2: 用户确认按 `familyId` 隔离数据
- Requirement 3: 用户要求当前一个小朋友，预留多小朋友
- Requirement 4: 用户要求多资产扩展
- Requirement 5: 用户要求原因枚举和备注
- Requirement 6: 用户要求奖励记录
- Requirement 7: 用户确认惩罚可扣成负数
- Requirement 8: 用户确认消费不可扣成负数
- Requirement 9: 用户确认错误记录使用反向修正事件
- Requirement 10: 用户要求首页余额和摘要
- Requirement 11: 用户要求事件日志查看
- Requirement 12: 用户确认趋势图进入首版
- Requirement 13: 用户要求事件日志为事实来源
- Requirement 14: 用户要求 CloudBase 首版并预留迁移
- Requirement 15: 用户确认当前支持 iOS / Android
- Requirement 16: 用户确认鸿蒙仅预留扩展
- Requirement 17: 用户要求前置准备清单

## Pending Inference Items

当前无待确认推理项。
