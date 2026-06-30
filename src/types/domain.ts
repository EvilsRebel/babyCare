export type EventType = 'reward' | 'penalty' | 'consume' | 'adjustment';
export type ReasonEventType = Exclude<EventType, 'adjustment'>;
export type BalanceDirection = 'increase' | 'decrease';
export type RecordStatus = 'active' | 'disabled';
export type FamilyMemberRole = 'admin' | 'member';
export type InviteCodeStatus = RecordStatus;

export interface User {
  /** 用户 ID */
  id: string;
  /** 登录身份标识 */
  openId: string;
  /** 用户昵称 */
  nickname: string;
  /** 用户头像地址 */
  avatarUrl: string;
  /** 默认家庭 ID */
  defaultFamilyId: string;
  /** 创建时间 */
  createdAt: Date;
  /** 更新时间 */
  updatedAt: Date;
}

export interface Family {
  /** 家庭 ID */
  id: string;
  /** 家庭名称 */
  name: string;
  /** 创建人用户 ID */
  createdBy: string;
  /** 创建时间 */
  createdAt: Date;
  /** 更新时间 */
  updatedAt: Date;
}

export interface FamilyMember {
  /** 家庭成员记录 ID */
  id: string;
  /** 所属家庭 ID */
  familyId: string;
  /** 用户 ID */
  userId: string;
  /** 家庭成员角色 */
  role: FamilyMemberRole;
  /** 记录状态 */
  status: RecordStatus;
  /** 创建时间 */
  createdAt: Date;
}

export interface InviteCode {
  /** 邀请码记录 ID */
  id: string;
  /** 所属家庭 ID */
  familyId: string;
  /** 邀请码 hash */
  codeHash: string;
  /** 加入家庭后的角色 */
  role: FamilyMemberRole;
  /** 邀请码状态 */
  status: InviteCodeStatus;
  /** 过期时间 */
  expiresAt: Date;
  /** 最大使用次数 */
  maxUses: number;
  /** 已使用次数 */
  usedCount: number;
  /** 创建人用户 ID */
  createdBy: string;
  /** 创建时间 */
  createdAt: Date;
  /** 更新时间 */
  updatedAt: Date;
}

export interface Child {
  /** 小朋友 ID */
  id: string;
  /** 所属家庭 ID */
  familyId: string;
  /** 小朋友名称 */
  name: string;
  /** 小朋友头像标识或地址 */
  avatar: string;
  /** 记录状态 */
  status: RecordStatus;
  /** 创建时间 */
  createdAt: Date;
  /** 更新时间 */
  updatedAt: Date;
}

export interface AssetType {
  /** 资产类型 ID */
  id: string;
  /** 所属家庭 ID */
  familyId: string;
  /** 资产类型编码 */
  code: string;
  /** 资产类型名称 */
  name: string;
  /** 资产图标标识 */
  icon: string;
  /** 排序序号 */
  sortOrder: number;
  /** 记录状态 */
  status: RecordStatus;
  /** 创建时间 */
  createdAt: Date;
  /** 更新时间 */
  updatedAt: Date;
}

export interface ReasonCode {
  /** 原因编码 ID */
  id: string;
  /** 所属家庭 ID */
  familyId: string;
  /** 关联资产类型 ID */
  assetTypeId: string;
  /** 适用事件类型 */
  eventType: ReasonEventType;
  /** 原因名称 */
  name: string;
  /** 默认金额 */
  defaultAmount: number;
  /** 排序序号 */
  sortOrder: number;
  /** 记录状态 */
  status: RecordStatus;
  /** 创建时间 */
  createdAt: Date;
  /** 更新时间 */
  updatedAt: Date;
}

export interface AssetSnapshot {
  /** 资产类型 ID */
  id: string;
  /** 资产类型编码 */
  code: string;
  /** 资产类型名称 */
  name: string;
  /** 资产图标标识 */
  icon: string;
}

export interface ReasonSnapshot {
  /** 原因编码 ID */
  id: string;
  /** 事件类型 */
  eventType: ReasonEventType;
  /** 原因名称 */
  name: string;
}

export interface EventLog {
  /** 事件日志 ID */
  id: string;
  /** 所属家庭 ID */
  familyId: string;
  /** 所属小朋友 ID */
  childId: string;
  /** 关联资产类型 ID */
  assetTypeId: string;
  /** 资产快照 */
  assetSnapshot: AssetSnapshot;
  /** 事件类型 */
  eventType: EventType;
  /** 余额变动方向 */
  direction: BalanceDirection;
  /** amount 使用正数语义，增减方向由 direction 表达 */
  amount: number;
  /** 原因编码 ID */
  reasonCodeId: string;
  /** 原因快照 */
  reasonSnapshot: ReasonSnapshot;
  /** 备注 */
  note: string;
  /** 关联原事件 ID，用于修正记录 */
  relatedEventId?: string;
  /** 创建人用户 ID */
  createdBy: string;
  /** 创建时间 */
  createdAt: Date;
}

export interface Balance {
  /** 余额记录 ID */
  id: string;
  /** 所属家庭 ID */
  familyId: string;
  /** 所属小朋友 ID */
  childId: string;
  /** 关联资产类型 ID */
  assetTypeId: string;
  /** 当前余额 */
  balance: number;
  /** 更新时间 */
  updatedAt: Date;
}

export interface BalanceTotals {
  /** 奖励累计金额 */
  rewardAmount: number;
  /** 惩罚累计金额 */
  penaltyAmount: number;
  /** 消费累计金额 */
  consumeAmount: number;
  /** 修正累计金额 */
  adjustmentAmount: number;
}

export interface BalanceSummary {
  /** 当前启用小朋友，未配置时为空 */
  child: Child | null;
  /** 当前家庭下启用资产类型列表 */
  assets: AssetType[];
  /** 各资产余额列表 */
  balances: Balance[];
  /** 各类事件累计汇总 */
  totals: BalanceTotals;
}

export interface TrendPoint {
  /** 统计日期，格式为 YYYY-MM-DD */
  date: string;
  /** 当日结余 */
  balance: number;
  /** 当日奖励金额 */
  rewardAmount: number;
  /** 当日惩罚金额 */
  penaltyAmount: number;
  /** 当日消费金额 */
  consumeAmount: number;
  /** 当日修正金额 */
  adjustmentAmount: number;
}

export interface TrendTotals extends BalanceTotals {
  /** 区间净变化金额 */
  netChange: number;
}

export interface TrendResult {
  /** 趋势点列表 */
  points: TrendPoint[];
  /** 趋势汇总 */
  totals: TrendTotals;
}
