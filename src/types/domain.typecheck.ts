import type { AssetType, Balance, Child, EventLog, ReasonCode } from './index';

const validChild: Child = {
  id: 'child-1',
  familyId: 'family-1',
  name: '小朋友',
  avatar: '#ffd166',
  status: 'active',
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  updatedAt: new Date('2026-01-02T00:00:00.000Z'),
};

const validAssetType: AssetType = {
  id: 'asset-1',
  familyId: 'family-1',
  code: 'star',
  name: '星星',
  icon: 'star',
  sortOrder: 1,
  status: 'active',
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  updatedAt: new Date('2026-01-02T00:00:00.000Z'),
};

const validReasonCode: ReasonCode = {
  id: 'reason-1',
  familyId: 'family-1',
  assetTypeId: 'asset-1',
  eventType: 'reward',
  name: '整理房间',
  defaultAmount: 2,
  sortOrder: 1,
  status: 'active',
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  updatedAt: new Date('2026-01-02T00:00:00.000Z'),
};

const validEventLog: EventLog = {
  id: 'event-1',
  familyId: 'family-1',
  childId: 'child-1',
  assetTypeId: 'asset-1',
  assetSnapshot: {
    id: 'asset-1',
    code: 'star',
    name: '星星',
    icon: 'star',
  },
  eventType: 'reward',
  direction: 'increase',
  amount: 2,
  reasonCodeId: 'reason-1',
  reasonSnapshot: {
    id: 'reason-1',
    eventType: 'reward',
    name: '整理房间',
  },
  note: '做得好',
  createdBy: 'user-1',
  createdAt: new Date('2026-01-02T00:00:00.000Z'),
};

const validBalance: Balance = {
  id: 'balance-1',
  familyId: 'family-1',
  childId: 'child-1',
  assetTypeId: 'asset-1',
  balance: 10,
  updatedAt: new Date('2026-01-02T00:00:00.000Z'),
};

void validChild;
void validAssetType;
void validReasonCode;
void validEventLog;
void validBalance;

// @ts-expect-error Child.familyId is required
const invalidChild: Child = {
  id: 'child-2',
  name: '缺少家庭',
  avatar: '#ffd166',
  status: 'active',
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  updatedAt: new Date('2026-01-02T00:00:00.000Z'),
};

// @ts-expect-error AssetType.familyId is required
const invalidAssetType: AssetType = {
  id: 'asset-2',
  code: 'coin',
  name: '金币',
  icon: 'circle',
  sortOrder: 2,
  status: 'active',
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  updatedAt: new Date('2026-01-02T00:00:00.000Z'),
};

// @ts-expect-error ReasonCode.assetTypeId is required
const invalidReasonCode: ReasonCode = {
  id: 'reason-2',
  familyId: 'family-1',
  eventType: 'reward',
  name: '缺少资产',
  defaultAmount: 1,
  sortOrder: 2,
  status: 'active',
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  updatedAt: new Date('2026-01-02T00:00:00.000Z'),
};

// @ts-expect-error EventLog.childId is required
const invalidEventLog: EventLog = {
  id: 'event-2',
  familyId: 'family-1',
  assetTypeId: 'asset-1',
  assetSnapshot: {
    id: 'asset-1',
    code: 'star',
    name: '星星',
    icon: 'star',
  },
  eventType: 'reward',
  direction: 'increase',
  amount: 1,
  reasonCodeId: 'reason-1',
  reasonSnapshot: {
    id: 'reason-1',
    eventType: 'reward',
    name: '整理房间',
  },
  note: '缺少 childId',
  createdBy: 'user-1',
  createdAt: new Date('2026-01-02T00:00:00.000Z'),
};

// @ts-expect-error Balance.assetTypeId is required
const invalidBalance: Balance = {
  id: 'balance-2',
  familyId: 'family-1',
  childId: 'child-1',
  balance: 10,
  updatedAt: new Date('2026-01-02T00:00:00.000Z'),
};

void invalidChild;
void invalidAssetType;
void invalidReasonCode;
void invalidEventLog;
void invalidBalance;
