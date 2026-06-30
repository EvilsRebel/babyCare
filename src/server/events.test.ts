import { EventRuleError } from '@/domain/events';
import type { AssetType, Balance, Child, EventLog, FamilyMember, ReasonCode } from '@/types';

import { ServerError } from './family';
import { createCreateEventHandler, createEventService, createListEventsHandler } from './events';

describe('event service', () => {
  it('creates reward event and updates balance after writing event log', async () => {
    const repository = createMemoryEventRepository({
      members: [createMember({ familyId: 'family-1', userId: 'user-1' })],
      children: [createChild({ familyId: 'family-1', id: 'child-1' })],
      assets: [createAsset({ familyId: 'family-1', id: 'asset-1', name: '星星' })],
      reasons: [createReason({ familyId: 'family-1', id: 'reason-1', assetTypeId: 'asset-1', name: '整理房间' })],
      balances: [createBalance({ familyId: 'family-1', childId: 'child-1', assetTypeId: 'asset-1', balance: 2 })],
    });
    const service = createEventService({ repository, now: createNow() });

    const result = await service.createEvent({
      userId: 'user-1',
      familyId: 'family-1',
      childId: 'child-1',
      assetTypeId: 'asset-1',
      eventType: 'reward',
      reasonCodeId: 'reason-1',
      amount: 3,
      note: '做得好',
    });

    expect(result.event).toEqual(
      expect.objectContaining({
        familyId: 'family-1',
        childId: 'child-1',
        assetTypeId: 'asset-1',
        eventType: 'reward',
        direction: 'increase',
        amount: 3,
        reasonCodeId: 'reason-1',
        note: '做得好',
        createdBy: 'user-1',
      }),
    );
    expect(result.balance.balance).toBe(5);
    expect(repository.operations).toEqual(['createEvent', 'updateBalance']);
  });

  it('allows penalty to make balance negative', async () => {
    const repository = createMemoryEventRepository({
      members: [createMember({ familyId: 'family-1', userId: 'user-1' })],
      children: [createChild({ familyId: 'family-1', id: 'child-1' })],
      assets: [createAsset({ familyId: 'family-1', id: 'asset-1' })],
      reasons: [createReason({ familyId: 'family-1', id: 'reason-1', assetTypeId: 'asset-1', eventType: 'penalty' })],
      balances: [createBalance({ familyId: 'family-1', childId: 'child-1', assetTypeId: 'asset-1', balance: 1 })],
    });
    const service = createEventService({ repository, now: createNow() });

    const result = await service.createEvent({
      userId: 'user-1',
      familyId: 'family-1',
      childId: 'child-1',
      assetTypeId: 'asset-1',
      eventType: 'penalty',
      reasonCodeId: 'reason-1',
      amount: 3,
      note: '拖拉',
    });

    expect(result.event.direction).toBe('decrease');
    expect(result.balance.balance).toBe(-2);
  });

  it('rejects consume when current balance is insufficient', async () => {
    const repository = createMemoryEventRepository({
      members: [createMember({ familyId: 'family-1', userId: 'user-1' })],
      children: [createChild({ familyId: 'family-1', id: 'child-1' })],
      assets: [createAsset({ familyId: 'family-1', id: 'asset-1' })],
      reasons: [createReason({ familyId: 'family-1', id: 'reason-1', assetTypeId: 'asset-1', eventType: 'consume' })],
      balances: [createBalance({ familyId: 'family-1', childId: 'child-1', assetTypeId: 'asset-1', balance: 1 })],
    });
    const service = createEventService({ repository, now: createNow() });

    await expect(
      service.createEvent({
        userId: 'user-1',
        familyId: 'family-1',
        childId: 'child-1',
        assetTypeId: 'asset-1',
        eventType: 'consume',
        reasonCodeId: 'reason-1',
        amount: 3,
        note: '兑换',
      }),
    ).rejects.toThrow(new EventRuleError('INSUFFICIENT_BALANCE'));
    expect(repository.events).toHaveLength(0);
  });

  it('persists asset and reason snapshots when creating event', async () => {
    const repository = createMemoryEventRepository({
      members: [createMember({ familyId: 'family-1', userId: 'user-1' })],
      children: [createChild({ familyId: 'family-1', id: 'child-1' })],
      assets: [createAsset({ familyId: 'family-1', id: 'asset-1', code: 'flower', name: '小红花', icon: 'flower' })],
      reasons: [createReason({ familyId: 'family-1', id: 'reason-1', assetTypeId: 'asset-1', name: '整理房间' })],
    });
    const service = createEventService({ repository, now: createNow() });

    const result = await service.createEvent({
      userId: 'user-1',
      familyId: 'family-1',
      childId: 'child-1',
      assetTypeId: 'asset-1',
      eventType: 'reward',
      reasonCodeId: 'reason-1',
      amount: 1,
      note: '做得好',
    });

    expect(result.event.assetSnapshot).toEqual({ id: 'asset-1', code: 'flower', name: '小红花', icon: 'flower' });
    expect(result.event.reasonSnapshot).toEqual({ id: 'reason-1', eventType: 'reward', name: '整理房间' });
  });

  it('rejects cross-family access and records outside the family', async () => {
    const repository = createMemoryEventRepository({
      members: [createMember({ familyId: 'family-1', userId: 'user-1' })],
      children: [createChild({ familyId: 'family-2', id: 'child-1' })],
      assets: [createAsset({ familyId: 'family-1', id: 'asset-1' })],
      reasons: [createReason({ familyId: 'family-1', id: 'reason-1', assetTypeId: 'asset-1' })],
    });
    const service = createEventService({ repository, now: createNow() });

    await expect(
      service.createEvent({
        userId: 'user-1',
        familyId: 'family-2',
        childId: 'child-1',
        assetTypeId: 'asset-1',
        eventType: 'reward',
        reasonCodeId: 'reason-1',
        amount: 1,
        note: '做得好',
      }),
    ).rejects.toThrow(new ServerError('FORBIDDEN'));

    await expect(
      service.createEvent({
        userId: 'user-1',
        familyId: 'family-1',
        childId: 'child-1',
        assetTypeId: 'asset-1',
        eventType: 'reward',
        reasonCodeId: 'reason-1',
        amount: 1,
        note: '做得好',
      }),
    ).rejects.toThrow(new ServerError('VALIDATION_ERROR'));
  });

  it('rejects non-positive amount', async () => {
    const repository = createMemoryEventRepository({
      members: [createMember({ familyId: 'family-1', userId: 'user-1' })],
      children: [createChild({ familyId: 'family-1', id: 'child-1' })],
      assets: [createAsset({ familyId: 'family-1', id: 'asset-1' })],
      reasons: [createReason({ familyId: 'family-1', id: 'reason-1', assetTypeId: 'asset-1' })],
    });
    const service = createEventService({ repository, now: createNow() });

    await expect(
      service.createEvent({
        userId: 'user-1',
        familyId: 'family-1',
        childId: 'child-1',
        assetTypeId: 'asset-1',
        eventType: 'reward',
        reasonCodeId: 'reason-1',
        amount: 0,
        note: '做得好',
      }),
    ).rejects.toThrow(new EventRuleError('INVALID_AMOUNT'));
  });
});

describe('event list service', () => {
  it('lists events with filters, pagination and createdAt descending order', async () => {
    const repository = createMemoryEventRepository({
      members: [createMember({ familyId: 'family-1', userId: 'user-1' })],
      events: [
        createEvent({ id: 'event-old', familyId: 'family-1', childId: 'child-1', assetTypeId: 'asset-1', eventType: 'reward', createdAt: new Date('2026-01-01T08:00:00.000Z') }),
        createEvent({ id: 'event-new', familyId: 'family-1', childId: 'child-1', assetTypeId: 'asset-1', eventType: 'reward', createdAt: new Date('2026-01-02T08:00:00.000Z') }),
        createEvent({ id: 'event-penalty', familyId: 'family-1', childId: 'child-1', assetTypeId: 'asset-1', eventType: 'penalty', createdAt: new Date('2026-01-03T08:00:00.000Z') }),
        createEvent({ id: 'event-other-asset', familyId: 'family-1', childId: 'child-1', assetTypeId: 'asset-2', eventType: 'reward', createdAt: new Date('2026-01-04T08:00:00.000Z') }),
        createEvent({ id: 'event-other-family', familyId: 'family-2', childId: 'child-1', assetTypeId: 'asset-1', eventType: 'reward', createdAt: new Date('2026-01-05T08:00:00.000Z') }),
      ],
    });
    const service = createEventService({ repository, now: createNow() });

    const result = await service.listEvents({
      userId: 'user-1',
      familyId: 'family-1',
      childId: 'child-1',
      assetTypeId: 'asset-1',
      eventType: 'reward',
      startDate: '2026-01-01',
      endDate: '2026-01-02',
      page: 1,
      pageSize: 1,
    });

    expect(result.items.map((event) => event.id)).toEqual(['event-new']);
    expect(result.total).toBe(2);
    expect(result.page).toBe(1);
    expect(result.pageSize).toBe(1);
  });

  it('rejects cross-family access before listing events', async () => {
    const repository = createMemoryEventRepository({
      members: [createMember({ familyId: 'family-1', userId: 'user-1' })],
    });
    const service = createEventService({ repository, now: createNow() });

    await expect(service.listEvents({ userId: 'user-1', familyId: 'family-2', page: 1, pageSize: 20 })).rejects.toThrow(
      new ServerError('FORBIDDEN'),
    );
  });
});

describe('event handlers', () => {
  it('uses session userId for list handler', async () => {
    const result = { items: [createEvent({ familyId: 'family-1' })], total: 1, page: 1, pageSize: 20 };
    const service = {
      listEvents: jest.fn().mockResolvedValue(result),
    };

    await createListEventsHandler(service)({
      userId: 'session-user',
      input: { familyId: 'family-1', eventType: 'reward', page: 1, pageSize: 20 },
    });

    expect(service.listEvents).toHaveBeenCalledWith({
      userId: 'session-user',
      familyId: 'family-1',
      eventType: 'reward',
      page: 1,
      pageSize: 20,
    });
  });

  it('uses session userId for create handler', async () => {
    const result = { event: createEvent({ familyId: 'family-1' }), balance: createBalance({ familyId: 'family-1' }) };
    const service = {
      createEvent: jest.fn().mockResolvedValue(result),
    };

    await createCreateEventHandler(service)({
      userId: 'session-user',
      input: {
        familyId: 'family-1',
        childId: 'child-1',
        assetTypeId: 'asset-1',
        eventType: 'reward',
        reasonCodeId: 'reason-1',
        amount: 1,
        note: '做得好',
      },
    });

    expect(service.createEvent).toHaveBeenCalledWith({
      userId: 'session-user',
      familyId: 'family-1',
      childId: 'child-1',
      assetTypeId: 'asset-1',
      eventType: 'reward',
      reasonCodeId: 'reason-1',
      amount: 1,
      note: '做得好',
    });
  });
});

function createMemoryEventRepository(initial: Partial<MemoryEventRepository> = {}): MemoryEventRepository {
  return {
    members: initial.members ?? [],
    children: initial.children ?? [],
    assets: initial.assets ?? [],
    reasons: initial.reasons ?? [],
    balances: initial.balances ?? [],
    events: initial.events ?? [],
    operations: initial.operations ?? [],
    async findActiveMember(familyId, userId) {
      return this.members.find((member) => member.familyId === familyId && member.userId === userId && member.status === 'active') ?? null;
    },
    async findChild(familyId, childId) {
      return this.children.find((child) => child.familyId === familyId && child.id === childId && child.status === 'active') ?? null;
    },
    async findAsset(familyId, assetTypeId) {
      return this.assets.find((asset) => asset.familyId === familyId && asset.id === assetTypeId && asset.status === 'active') ?? null;
    },
    async findReason(familyId, reasonCodeId) {
      return this.reasons.find((reason) => reason.familyId === familyId && reason.id === reasonCodeId && reason.status === 'active') ?? null;
    },
    async findBalance(familyId, childId, assetTypeId) {
      return this.balances.find((balance) => {
        return balance.familyId === familyId && balance.childId === childId && balance.assetTypeId === assetTypeId;
      }) ?? null;
    },
    async listEvents(query) {
      return this.events.filter((event) => {
        const eventDate = event.createdAt.toISOString().slice(0, 10);

        return (
          event.familyId === query.familyId &&
          (!query.childId || event.childId === query.childId) &&
          (!query.assetTypeId || event.assetTypeId === query.assetTypeId) &&
          (!query.eventType || event.eventType === query.eventType) &&
          (!query.startDate || eventDate >= query.startDate) &&
          (!query.endDate || eventDate <= query.endDate)
        );
      });
    },
    async createEvent(input) {
      const event = createEvent({ id: `event-${this.events.length + 1}`, ...input });
      this.operations.push('createEvent');
      this.events.push(event);

      return event;
    },
    async updateBalance(input) {
      const existing = await this.findBalance(input.familyId, input.childId, input.assetTypeId);
      const balance = existing ?? createBalance({ familyId: input.familyId, childId: input.childId, assetTypeId: input.assetTypeId });

      balance.balance = input.balance;
      balance.updatedAt = input.updatedAt;

      if (!existing) {
        this.balances.push(balance);
      }

      this.operations.push('updateBalance');

      return balance;
    },
  };
}

interface MemoryEventRepository {
  members: FamilyMember[];
  children: Child[];
  assets: AssetType[];
  reasons: ReasonCode[];
  balances: Balance[];
  events: EventLog[];
  operations: string[];
  findActiveMember(familyId: string, userId: string): Promise<FamilyMember | null>;
  findChild(familyId: string, childId: string): Promise<Child | null>;
  findAsset(familyId: string, assetTypeId: string): Promise<AssetType | null>;
  findReason(familyId: string, reasonCodeId: string): Promise<ReasonCode | null>;
  findBalance(familyId: string, childId: string, assetTypeId: string): Promise<Balance | null>;
  listEvents(query: {
    familyId: string;
    childId?: string;
    assetTypeId?: string;
    eventType?: EventLog['eventType'];
    startDate?: string;
    endDate?: string;
  }): Promise<EventLog[]>;
  createEvent(input: Omit<EventLog, 'id'>): Promise<EventLog>;
  updateBalance(input: Omit<Balance, 'id'>): Promise<Balance>;
}

function createNow() {
  return () => new Date('2026-01-01T00:00:00.000Z');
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

function createReason(input: Partial<ReasonCode> & Pick<ReasonCode, 'familyId' | 'id' | 'assetTypeId'>): ReasonCode {
  return {
    eventType: 'reward',
    name: '整理房间',
    defaultAmount: 1,
    sortOrder: 1,
    status: 'active',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    ...input,
  };
}

function createBalance(input: Partial<Balance> & Pick<Balance, 'familyId'>): Balance {
  return {
    id: `balance-${input.familyId}-${input.childId ?? 'child-1'}-${input.assetTypeId ?? 'asset-1'}`,
    childId: 'child-1',
    assetTypeId: 'asset-1',
    balance: 0,
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    ...input,
  };
}

function createEvent(input: Partial<EventLog> & Pick<EventLog, 'familyId'>): EventLog {
  return {
    id: 'event-1',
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
    amount: 1,
    reasonCodeId: 'reason-1',
    reasonSnapshot: {
      id: 'reason-1',
      eventType: 'reward',
      name: '整理房间',
    },
    note: '做得好',
    createdBy: 'user-1',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    ...input,
  };
}
