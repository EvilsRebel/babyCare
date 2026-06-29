export type EventType = 'reward' | 'penalty' | 'consume' | 'adjustment';
export type ReasonEventType = Exclude<EventType, 'adjustment'>;
export type BalanceDirection = 'increase' | 'decrease';
export type RecordStatus = 'active' | 'disabled';
export type FamilyMemberRole = 'admin';

export interface User {
  id: string;
  openId: string;
  nickname: string;
  avatarUrl: string;
  defaultFamilyId: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Family {
  id: string;
  name: string;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface FamilyMember {
  id: string;
  familyId: string;
  userId: string;
  role: FamilyMemberRole;
  status: RecordStatus;
  createdAt: Date;
}

export interface Child {
  id: string;
  familyId: string;
  name: string;
  avatar: string;
  status: RecordStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface AssetType {
  id: string;
  familyId: string;
  code: string;
  name: string;
  icon: string;
  sortOrder: number;
  status: RecordStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface ReasonCode {
  id: string;
  familyId: string;
  assetTypeId: string;
  eventType: ReasonEventType;
  name: string;
  defaultAmount: number;
  sortOrder: number;
  status: RecordStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface AssetSnapshot {
  id: string;
  code: string;
  name: string;
  icon: string;
}

export interface ReasonSnapshot {
  id: string;
  eventType: ReasonEventType;
  name: string;
}

export interface EventLog {
  id: string;
  familyId: string;
  childId: string;
  assetTypeId: string;
  assetSnapshot: AssetSnapshot;
  eventType: EventType;
  direction: BalanceDirection;
  /** amount 使用正数语义，增减方向由 direction 表达 */
  amount: number;
  reasonCodeId: string;
  reasonSnapshot: ReasonSnapshot;
  note: string;
  relatedEventId?: string;
  createdBy: string;
  createdAt: Date;
}

export interface Balance {
  id: string;
  familyId: string;
  childId: string;
  assetTypeId: string;
  balance: number;
  updatedAt: Date;
}

export interface BalanceTotals {
  rewardAmount: number;
  penaltyAmount: number;
  consumeAmount: number;
  adjustmentAmount: number;
}

export interface BalanceSummary {
  balances: Balance[];
  totals: BalanceTotals;
}

export interface TrendPoint {
  date: string;
  balance: number;
  rewardAmount: number;
  penaltyAmount: number;
  consumeAmount: number;
  adjustmentAmount: number;
}

export interface TrendTotals extends BalanceTotals {
  netChange: number;
}

export interface TrendResult {
  points: TrendPoint[];
  totals: TrendTotals;
}
