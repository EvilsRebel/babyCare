import type { AssetType, Balance, Child, EventLog, FamilyMember } from '@/types';

import { ServerError } from './family';
import { createBalanceRebuildHandler, createBalanceSummaryHandler, createBalanceService } from './balances';

describe('balance service', () => {
  it('returns active child, asset balances and today totals', async () => {
    const repository = createMemoryBalanceRepository({
      members: [createMember({ familyId: 'family-1', userId: 'user-1' })],
      children: [createChild({ familyId: 'family-1', id: 'child-1', name: '小朋友' })],
      assets: [
        createAsset({ familyId: 'family-1', id: 'asset-star', name: '星星' }),
        createAsset({ familyId: 'family-1', id: 'asset-flower', name: '小红花' }),
      ],
      balances: [
        createBalance({ familyId: 'family-1', childId: 'child-1', assetTypeId: 'asset-star', balance: -2 }),
        createBalance({ familyId: 'family-1', childId: 'child-1', assetTypeId: 'asset-flower', balance: 5 }),
      ],
      events: [
        createEvent({ familyId: 'family-1', childId: 'child-1', eventType: 'reward', amount: 3, createdAt: new Date('2026-01-01T08:00:00.000Z') }),
        createEvent({ familyId: 'family-1', childId: 'child-1', eventType: 'penalty', amount: 2, createdAt: new Date('2026-01-01T09:00:00.000Z') }),
        createEvent({ familyId: 'family-1', childId: 'child-1', eventType: 'consume', amount: 1, createdAt: new Date('2026-01-01T10:00:00.000Z') }),
        createEvent({ familyId: 'family-1', childId: 'child-1', eventType: 'adjustment', amount: 4, createdAt: new Date('2026-01-01T11:00:00.000Z') }),
        createEvent({ familyId: 'family-1', childId: 'child-1', eventType: 'reward', amount: 9, createdAt: new Date('2025-12-31T23:59:59.000Z') }),
      ],
    });
    const service = createBalanceService({ repository, now: createNow() });

    const summary = await service.getSummary({ userId: 'user-1', familyId: 'family-1', childId: 'child-1' });

    expect(summary.child?.name).toBe('小朋友');
    expect(summary.assets.map((asset) => asset.name)).toEqual(['星星', '小红花']);
    expect(summary.balances.map((balance) => balance.balance)).toEqual([-2, 5]);
    expect(summary.totals).toEqual({ rewardAmount: 3, penaltyAmount: 2, consumeAmount: 1, adjustmentAmount: 4 });
  });

  it('returns empty child and assets when not configured', async () => {
    const repository = createMemoryBalanceRepository({
      members: [createMember({ familyId: 'family-1', userId: 'user-1' })],
    });
    const service = createBalanceService({ repository, now: createNow() });

    const summary = await service.getSummary({ userId: 'user-1', familyId: 'family-1' });

    expect(summary.child).toBeNull();
    expect(summary.assets).toEqual([]);
    expect(summary.balances).toEqual([]);
  });

  it('rejects cross-family access before summarizing', async () => {
    const repository = createMemoryBalanceRepository({
      members: [createMember({ familyId: 'family-1', userId: 'user-1' })],
    });
    const service = createBalanceService({ repository, now: createNow() });

    await expect(service.getSummary({ userId: 'user-1', familyId: 'family-2' })).rejects.toThrow(new ServerError('FORBIDDEN'));
  });
});

describe('balance rebuild service', () => {
  it('rebuilds balance from ordered event logs including adjustments', async () => {
    const repository = createMemoryBalanceRepository({
      members: [createMember({ familyId: 'family-1', userId: 'user-1' })],
      balances: [createBalance({ familyId: 'family-1', childId: 'child-1', assetTypeId: 'asset-star', balance: 99 })],
      events: [
        createEvent({ familyId: 'family-1', childId: 'child-1', assetTypeId: 'asset-star', eventType: 'consume', direction: 'decrease', amount: 2, createdAt: new Date('2026-01-01T10:00:00.000Z') }),
        createEvent({ familyId: 'family-1', childId: 'child-1', assetTypeId: 'asset-star', eventType: 'reward', direction: 'increase', amount: 5, createdAt: new Date('2026-01-01T08:00:00.000Z') }),
        createEvent({ familyId: 'family-1', childId: 'child-1', assetTypeId: 'asset-star', eventType: 'penalty', direction: 'decrease', amount: 1, createdAt: new Date('2026-01-01T09:00:00.000Z') }),
        createEvent({ familyId: 'family-1', childId: 'child-1', assetTypeId: 'asset-star', eventType: 'adjustment', direction: 'increase', amount: 3, createdAt: new Date('2026-01-01T11:00:00.000Z') }),
        createEvent({ familyId: 'family-1', childId: 'child-1', assetTypeId: 'asset-flower', eventType: 'reward', direction: 'increase', amount: 10, createdAt: new Date('2026-01-01T12:00:00.000Z') }),
      ],
    });
    const service = createBalanceService({ repository, now: createNow() });

    const balance = await service.rebuildBalance({ userId: 'user-1', familyId: 'family-1', childId: 'child-1', assetTypeId: 'asset-star' });

    expect(balance.balance).toBe(5);
    expect(balance.updatedAt).toEqual(new Date('2026-01-01T12:00:00.000Z'));
  });

  it('rejects cross-family access before rebuilding balance', async () => {
    const repository = createMemoryBalanceRepository({
      members: [createMember({ familyId: 'family-1', userId: 'user-1' })],
    });
    const service = createBalanceService({ repository, now: createNow() });

    await expect(
      service.rebuildBalance({ userId: 'user-1', familyId: 'family-2', childId: 'child-1', assetTypeId: 'asset-star' }),
    ).rejects.toThrow(new ServerError('FORBIDDEN'));
  });
});

describe('balance handlers', () => {
  it('uses session userId for rebuild handler', async () => {
    const balance = createBalance({ familyId: 'family-1', childId: 'child-1', assetTypeId: 'asset-star' });
    const service = {
      rebuildBalance: jest.fn().mockResolvedValue(balance),
    };

    await createBalanceRebuildHandler(service)({
      userId: 'session-user',
      input: { familyId: 'family-1', childId: 'child-1', assetTypeId: 'asset-star' },
    });

    expect(service.rebuildBalance).toHaveBeenCalledWith({
      userId: 'session-user',
      familyId: 'family-1',
      childId: 'child-1',
      assetTypeId: 'asset-star',
    });
  });

  it('uses session userId for summary handler', async () => {
    const summary = createEmptySummary();
    const service = {
      getSummary: jest.fn().mockResolvedValue(summary),
    };

    await createBalanceSummaryHandler(service)({
      userId: 'session-user',
      input: { familyId: 'family-1', childId: 'child-1' },
    });

    expect(service.getSummary).toHaveBeenCalledWith({ userId: 'session-user', familyId: 'family-1', childId: 'child-1' });
  });
});

function createMemoryBalanceRepository(initial: Partial<MemoryBalanceRepository> = {}): MemoryBalanceRepository {
  return {
    members: initial.members ?? [],
    children: initial.children ?? [],
    assets: initial.assets ?? [],
    balances: initial.balances ?? [],
    events: initial.events ?? [],
    async findActiveMember(familyId, userId) {
      return this.members.find((member) => member.familyId === familyId && member.userId === userId && member.status === 'active') ?? null;
    },
    async findActiveChild(familyId, childId) {
      return this.children.find((child) => {
        return child.familyId === familyId && child.status === 'active' && (!childId || child.id === childId);
      }) ?? null;
    },
    async listAssets(familyId) {
      return this.assets.filter((asset) => asset.familyId === familyId && asset.status === 'active');
    },
    async listBalances(familyId, childId) {
      return this.balances.filter((balance) => balance.familyId === familyId && balance.childId === childId);
    },
    async listEventsForDay(familyId, childId, day) {
      return this.events.filter((event) => {
        return event.familyId === familyId && event.childId === childId && event.createdAt.toISOString().startsWith(day);
      });
    },
    async listEventsForBalance(familyId, childId, assetTypeId) {
      return this.events.filter((event) => {
        return event.familyId === familyId && event.childId === childId && event.assetTypeId === assetTypeId;
      });
    },
    async updateBalance(input) {
      const existing = this.balances.find((balance) => {
        return balance.familyId === input.familyId && balance.childId === input.childId && balance.assetTypeId === input.assetTypeId;
      });
      const balance = existing ?? createBalance({ familyId: input.familyId, childId: input.childId, assetTypeId: input.assetTypeId });

      balance.balance = input.balance;
      balance.updatedAt = input.updatedAt;

      if (!existing) {
        this.balances.push(balance);
      }

      return balance;
    },
  };
}

interface MemoryBalanceRepository {
  members: FamilyMember[];
  children: Child[];
  assets: AssetType[];
  balances: Balance[];
  events: EventLog[];
  findActiveMember(familyId: string, userId: string): Promise<FamilyMember | null>;
  findActiveChild(familyId: string, childId?: string): Promise<Child | null>;
  listAssets(familyId: string): Promise<AssetType[]>;
  listBalances(familyId: string, childId: string): Promise<Balance[]>;
  listEventsForDay(familyId: string, childId: string, day: string): Promise<EventLog[]>;
  listEventsForBalance(familyId: string, childId: string, assetTypeId: string): Promise<EventLog[]>;
  updateBalance(input: Omit<Balance, 'id'>): Promise<Balance>;
}

function createNow() {
  return () => new Date('2026-01-01T12:00:00.000Z');
}

function createEmptySummary() {
  return {
    child: null,
    assets: [],
    balances: [],
    totals: { rewardAmount: 0, penaltyAmount: 0, consumeAmount: 0, adjustmentAmount: 0 },
  };
}

function createMember(input: Partial<FamilyMember> & Pick<FamilyMember, 'familyId' | 'userId'>): FamilyMember {
  return {
    id: `member-${input.familyId}-${input.userId}`,
    role: 'admin',
    status: 'active',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    ...input,
  };
}

function createChild(input: Partial<Child> & Pick<Child, 'familyId' | 'id'>): Child {
  return {
    name: '小朋友',
    avatar: '#ffd166',
    status: 'active',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    ...input,
  };
}

function createAsset(input: Partial<AssetType> & Pick<AssetType, 'familyId' | 'id'>): AssetType {
  return {
    code: 'star',
    name: '星星',
    icon: 'star',
    sortOrder: 1,
    status: 'active',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    ...input,
  };
}

function createBalance(input: Partial<Balance> & Pick<Balance, 'familyId' | 'childId' | 'assetTypeId'>): Balance {
  return {
    id: `balance-${input.assetTypeId}`,
    balance: 0,
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    ...input,
  };
}

function createEvent(input: Partial<EventLog> & Pick<EventLog, 'familyId' | 'childId' | 'eventType' | 'amount' | 'createdAt'>): EventLog {
  return {
    id: `event-${input.eventType}-${input.amount}`,
    assetTypeId: 'asset-star',
    assetSnapshot: { id: 'asset-star', code: 'star', name: '星星', icon: 'star' },
    direction: input.eventType === 'reward' ? 'increase' : 'decrease',
    reasonCodeId: 'reason-1',
    reasonSnapshot: { id: 'reason-1', eventType: input.eventType === 'adjustment' ? 'reward' : input.eventType, name: '原因' },
    note: '备注',
    createdBy: 'user-1',
    ...input,
  };
}
