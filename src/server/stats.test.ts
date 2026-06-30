import type { EventLog, FamilyMember } from '@/types';

import { ServerError } from './family';
import { createStatsService, createTrendHandler, StatsRuleError } from './stats';

describe('stats service', () => {
  it('aggregates daily balance trend and totals including adjustments', async () => {
    const repository = createMemoryStatsRepository({
      members: [createMember({ familyId: 'family-1', userId: 'user-1' })],
      events: [
        createEvent({ familyId: 'family-1', childId: 'child-1', assetTypeId: 'asset-star', eventType: 'reward', direction: 'increase', amount: 5, createdAt: new Date('2026-01-01T08:00:00.000Z') }),
        createEvent({ familyId: 'family-1', childId: 'child-1', assetTypeId: 'asset-star', eventType: 'penalty', direction: 'decrease', amount: 2, createdAt: new Date('2026-01-01T09:00:00.000Z') }),
        createEvent({ familyId: 'family-1', childId: 'child-1', assetTypeId: 'asset-star', eventType: 'consume', direction: 'decrease', amount: 1, createdAt: new Date('2026-01-02T09:00:00.000Z') }),
        createEvent({ familyId: 'family-1', childId: 'child-1', assetTypeId: 'asset-star', eventType: 'adjustment', direction: 'increase', amount: 3, createdAt: new Date('2026-01-03T09:00:00.000Z') }),
        createEvent({ familyId: 'family-1', childId: 'child-1', assetTypeId: 'asset-flower', eventType: 'reward', direction: 'increase', amount: 9, createdAt: new Date('2026-01-03T10:00:00.000Z') }),
      ],
    });
    const service = createStatsService({ repository });

    const trend = await service.getTrend({
      userId: 'user-1',
      familyId: 'family-1',
      childId: 'child-1',
      assetTypeId: 'asset-star',
      startDate: '2026-01-01',
      endDate: '2026-01-03',
    });

    expect(trend.points).toEqual([
      { date: '2026-01-01', balance: 3, rewardAmount: 5, penaltyAmount: 2, consumeAmount: 0, adjustmentAmount: 0 },
      { date: '2026-01-02', balance: 2, rewardAmount: 0, penaltyAmount: 0, consumeAmount: 1, adjustmentAmount: 0 },
      { date: '2026-01-03', balance: 5, rewardAmount: 0, penaltyAmount: 0, consumeAmount: 0, adjustmentAmount: 3 },
    ]);
    expect(trend.totals).toEqual({ rewardAmount: 5, penaltyAmount: 2, consumeAmount: 1, adjustmentAmount: 3, netChange: 5 });
  });

  it('returns empty points and totals when range has no events', async () => {
    const repository = createMemoryStatsRepository({
      members: [createMember({ familyId: 'family-1', userId: 'user-1' })],
    });
    const service = createStatsService({ repository });

    const trend = await service.getTrend({
      userId: 'user-1',
      familyId: 'family-1',
      childId: 'child-1',
      assetTypeId: 'asset-star',
      startDate: '2026-01-01',
      endDate: '2026-01-07',
    });

    expect(trend.points).toEqual([]);
    expect(trend.totals).toEqual({ rewardAmount: 0, penaltyAmount: 0, consumeAmount: 0, adjustmentAmount: 0, netChange: 0 });
  });

  it('rejects date range longer than three months', async () => {
    const repository = createMemoryStatsRepository({
      members: [createMember({ familyId: 'family-1', userId: 'user-1' })],
    });
    const service = createStatsService({ repository });

    await expect(
      service.getTrend({
        userId: 'user-1',
        familyId: 'family-1',
        childId: 'child-1',
        assetTypeId: 'asset-star',
        startDate: '2026-01-01',
        endDate: '2026-04-02',
      }),
    ).rejects.toThrow(new StatsRuleError('TREND_RANGE_TOO_LONG'));
  });

  it('rejects cross-family access before querying trend', async () => {
    const repository = createMemoryStatsRepository({
      members: [createMember({ familyId: 'family-1', userId: 'user-1' })],
    });
    const service = createStatsService({ repository });

    await expect(
      service.getTrend({
        userId: 'user-1',
        familyId: 'family-2',
        childId: 'child-1',
        assetTypeId: 'asset-star',
        startDate: '2026-01-01',
        endDate: '2026-01-07',
      }),
    ).rejects.toThrow(new ServerError('FORBIDDEN'));
  });
});

describe('stats handlers', () => {
  it('uses session userId for trend handler', async () => {
    const trend = { points: [], totals: { rewardAmount: 0, penaltyAmount: 0, consumeAmount: 0, adjustmentAmount: 0, netChange: 0 } };
    const service = {
      getTrend: jest.fn().mockResolvedValue(trend),
    };

    await createTrendHandler(service)({
      userId: 'session-user',
      input: { familyId: 'family-1', childId: 'child-1', assetTypeId: 'asset-star', startDate: '2026-01-01', endDate: '2026-01-07' },
    });

    expect(service.getTrend).toHaveBeenCalledWith({
      userId: 'session-user',
      familyId: 'family-1',
      childId: 'child-1',
      assetTypeId: 'asset-star',
      startDate: '2026-01-01',
      endDate: '2026-01-07',
    });
  });
});

function createMemoryStatsRepository(initial: Partial<MemoryStatsRepository> = {}): MemoryStatsRepository {
  return {
    members: initial.members ?? [],
    events: initial.events ?? [],
    async findActiveMember(familyId, userId) {
      return this.members.find((member) => member.familyId === familyId && member.userId === userId && member.status === 'active') ?? null;
    },
    async listTrendEvents(query) {
      return this.events.filter((event) => {
        const eventDate = event.createdAt.toISOString().slice(0, 10);

        return (
          event.familyId === query.familyId &&
          event.childId === query.childId &&
          event.assetTypeId === query.assetTypeId &&
          eventDate >= query.startDate &&
          eventDate <= query.endDate
        );
      });
    },
  };
}

interface MemoryStatsRepository {
  members: FamilyMember[];
  events: EventLog[];
  findActiveMember(familyId: string, userId: string): Promise<FamilyMember | null>;
  listTrendEvents(query: { familyId: string; childId: string; assetTypeId: string; startDate: string; endDate: string }): Promise<EventLog[]>;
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

function createEvent(input: Partial<EventLog> & Pick<EventLog, 'familyId' | 'childId' | 'assetTypeId' | 'eventType' | 'direction' | 'amount' | 'createdAt'>): EventLog {
  return {
    id: `event-${input.eventType}-${input.amount}`,
    assetSnapshot: { id: input.assetTypeId, code: 'star', name: '星星', icon: 'star' },
    reasonCodeId: 'reason-1',
    reasonSnapshot: { id: 'reason-1', eventType: input.eventType === 'adjustment' ? 'reward' : input.eventType, name: '原因' },
    note: '备注',
    createdBy: 'user-1',
    ...input,
  };
}
