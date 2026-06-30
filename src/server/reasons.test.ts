import type { FamilyMember, ReasonCode, ReasonEventType, RecordStatus } from '@/types';
import { ServerError } from './family';
import { createListReasonsHandler, createReasonService, createSaveReasonHandler } from './reasons';

describe('reason service', () => {
  it('lists reasons by event type, asset and status', async () => {
    const repository = createMemoryReasonRepository({
      members: [createMember({ familyId: 'family-1', userId: 'user-1' })],
      reasons: [
        createReason({ familyId: 'family-1', assetTypeId: 'asset-1', eventType: 'reward', status: 'active', name: '整理房间' }),
        createReason({ familyId: 'family-1', assetTypeId: 'asset-1', eventType: 'penalty', status: 'active', name: '拖拉' }),
        createReason({ familyId: 'family-1', assetTypeId: 'asset-2', eventType: 'reward', status: 'active', name: '小红花奖励' }),
        createReason({ familyId: 'family-1', assetTypeId: 'asset-1', eventType: 'reward', status: 'disabled', name: '旧奖励' }),
      ],
    });
    const service = createReasonService({ repository, now: createNow() });

    const reasons = await service.listReasons({
      userId: 'user-1',
      familyId: 'family-1',
      assetTypeId: 'asset-1',
      eventType: 'reward',
      status: 'active',
    });

    expect(reasons.map((reason) => reason.name)).toEqual(['整理房间']);
  });

  it('saves reason with defaultAmount fallback to 1', async () => {
    const repository = createMemoryReasonRepository({
      members: [createMember({ familyId: 'family-1', userId: 'user-1' })],
    });
    const service = createReasonService({ repository, now: createNow() });

    const reason = await service.saveReason({
      userId: 'user-1',
      familyId: 'family-1',
      assetTypeId: 'asset-1',
      eventType: 'reward',
      name: '整理房间',
      defaultAmount: undefined,
      sortOrder: 1,
      status: 'active',
    });

    expect(reason).toEqual(
      expect.objectContaining({
        familyId: 'family-1',
        assetTypeId: 'asset-1',
        eventType: 'reward',
        name: '整理房间',
        defaultAmount: 1,
        status: 'active',
      }),
    );
  });

  it('rejects cross-family access before listing or saving', async () => {
    const repository = createMemoryReasonRepository({
      members: [createMember({ familyId: 'family-1', userId: 'user-1' })],
    });
    const service = createReasonService({ repository, now: createNow() });

    await expect(service.listReasons({ userId: 'user-1', familyId: 'family-2' })).rejects.toThrow(
      new ServerError('FORBIDDEN'),
    );
    await expect(
      service.saveReason({
        userId: 'user-1',
        familyId: 'family-2',
        assetTypeId: 'asset-1',
        eventType: 'reward',
        name: '整理房间',
        defaultAmount: 1,
        sortOrder: 1,
        status: 'active',
      }),
    ).rejects.toThrow(new ServerError('FORBIDDEN'));
  });
});

describe('reason handlers', () => {
  it('uses session userId for list and save handlers', async () => {
    const reason = createReason({ familyId: 'family-1', assetTypeId: 'asset-1', eventType: 'reward', name: '整理房间' });
    const service = {
      listReasons: jest.fn().mockResolvedValue([reason]),
      saveReason: jest.fn().mockResolvedValue(reason),
    };

    await createListReasonsHandler(service)({
      userId: 'session-user',
      input: { familyId: 'family-1', eventType: 'reward', status: 'active' },
    });
    await createSaveReasonHandler(service)({
      userId: 'session-user',
      input: {
        familyId: 'family-1',
        assetTypeId: 'asset-1',
        eventType: 'reward',
        name: '整理房间',
        defaultAmount: 2,
        sortOrder: 1,
        status: 'active',
      },
    });

    expect(service.listReasons).toHaveBeenCalledWith({
      userId: 'session-user',
      familyId: 'family-1',
      eventType: 'reward',
      status: 'active',
    });
    expect(service.saveReason).toHaveBeenCalledWith({
      userId: 'session-user',
      familyId: 'family-1',
      assetTypeId: 'asset-1',
      eventType: 'reward',
      name: '整理房间',
      defaultAmount: 2,
      sortOrder: 1,
      status: 'active',
    });
  });
});

function createMemoryReasonRepository(initial: Partial<MemoryReasonRepository> = {}): MemoryReasonRepository {
  return {
    reasons: initial.reasons ?? [],
    members: initial.members ?? [],
    async listReasons(query) {
      return this.reasons.filter((reason) => {
        return (
          reason.familyId === query.familyId &&
          (!query.assetTypeId || reason.assetTypeId === query.assetTypeId) &&
          (!query.eventType || reason.eventType === query.eventType) &&
          (!query.status || reason.status === query.status)
        );
      });
    },
    async saveReason(input) {
      if (input.reasonCodeId) {
        const existing = this.reasons.find((reason) => reason.id === input.reasonCodeId && reason.familyId === input.familyId);

        if (existing) {
          Object.assign(existing, input);
          return existing;
        }
      }

      const reason = createReason({
        id: `reason-${this.reasons.length + 1}`,
        familyId: input.familyId,
        assetTypeId: input.assetTypeId,
        eventType: input.eventType,
        name: input.name,
        defaultAmount: input.defaultAmount,
        sortOrder: input.sortOrder,
        status: input.status,
        createdAt: input.createdAt,
        updatedAt: input.updatedAt,
      });
      this.reasons.push(reason);

      return reason;
    },
    async findActiveMember(familyId, userId) {
      return this.members.find((member) => member.familyId === familyId && member.userId === userId && member.status === 'active') ?? null;
    },
  };
}

interface ReasonQuery {
  familyId: string;
  assetTypeId?: string;
  eventType?: ReasonEventType;
  status?: RecordStatus;
}

interface MemoryReasonRepository {
  reasons: ReasonCode[];
  members: FamilyMember[];
  listReasons(query: ReasonQuery): Promise<ReasonCode[]>;
  saveReason(input: {
    familyId: string;
    reasonCodeId?: string;
    assetTypeId: string;
    eventType: ReasonEventType;
    name: string;
    defaultAmount: number;
    sortOrder: number;
    status: RecordStatus;
    createdAt: Date;
    updatedAt: Date;
  }): Promise<ReasonCode>;
  findActiveMember(familyId: string, userId: string): Promise<FamilyMember | null>;
}

function createNow() {
  return () => new Date('2026-01-01T00:00:00.000Z');
}

function createReason(input: Partial<ReasonCode> & Pick<ReasonCode, 'familyId' | 'assetTypeId' | 'eventType' | 'name'>): ReasonCode {
  return {
    id: `reason-${input.eventType}`,
    defaultAmount: 1,
    sortOrder: 1,
    status: 'active',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    ...input,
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
