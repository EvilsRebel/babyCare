import type { AssetType, Family, FamilyMember, ReasonCode } from '@/types';
import {
  ServerError,
  assertFamilyMember,
  createFamilyService,
  requireFamilyMember,
} from './family';

describe('family service', () => {
  it('creates a family, binds current user as admin and initializes defaults', async () => {
    const repository = createMemoryFamilyRepository();
    const service = createFamilyService({ repository, now: createNow() });

    const family = await service.createFamily({ userId: 'user-1', name: '我的家庭' });

    expect(family.name).toBe('我的家庭');
    expect(repository.members).toEqual([
      expect.objectContaining({
        familyId: family.id,
        userId: 'user-1',
        role: 'admin',
        status: 'active',
      }),
    ]);
    expect(repository.assets).toEqual([
      expect.objectContaining({
        familyId: family.id,
        code: 'star',
        name: '星星',
        icon: 'star',
        sortOrder: 1,
        status: 'active',
      }),
    ]);
    expect(repository.reasons).toEqual([
      expect.objectContaining({ familyId: family.id, eventType: 'reward', name: '主动完成作业' }),
      expect.objectContaining({ familyId: family.id, eventType: 'penalty', name: '没有按时完成任务' }),
      expect.objectContaining({ familyId: family.id, eventType: 'consume', name: '兑换奖励' }),
    ]);
  });

  it('allows active family members to access a family', async () => {
    const repository = createMemoryFamilyRepository({
      members: [createMember({ familyId: 'family-1', userId: 'user-1', status: 'active' })],
    });

    await expect(assertFamilyMember({ repository, userId: 'user-1', familyId: 'family-1' })).resolves.toBeUndefined();
  });

  it('rejects cross-family access', async () => {
    const repository = createMemoryFamilyRepository({
      members: [createMember({ familyId: 'family-1', userId: 'user-1', status: 'active' })],
    });

    await expect(assertFamilyMember({ repository, userId: 'user-1', familyId: 'family-2' })).rejects.toThrow(
      new ServerError('FORBIDDEN'),
    );
  });

  it('wraps business handlers with family membership checks', async () => {
    const repository = createMemoryFamilyRepository({
      members: [createMember({ familyId: 'family-1', userId: 'user-1', status: 'active' })],
    });
    const handler = jest.fn().mockResolvedValue('ok');
    const guardedHandler = requireFamilyMember(repository, handler);

    await expect(guardedHandler({ userId: 'user-1', input: { familyId: 'family-1' } })).resolves.toBe('ok');
    await expect(guardedHandler({ userId: 'user-1', input: { familyId: 'family-2' } })).rejects.toThrow(
      new ServerError('FORBIDDEN'),
    );
    expect(handler).toHaveBeenCalledTimes(1);
  });
});

function createMemoryFamilyRepository(initial: Partial<MemoryFamilyRepository> = {}): MemoryFamilyRepository {
  return {
    families: initial.families ?? [],
    members: initial.members ?? [],
    assets: initial.assets ?? [],
    reasons: initial.reasons ?? [],
    async createFamily(input) {
      const family = createFamily(input);
      this.families.push(family);

      return family;
    },
    async createMember(input) {
      const member = createMember(input);
      this.members.push(member);

      return member;
    },
    async createAsset(input) {
      const asset = createAsset(input);
      this.assets.push(asset);

      return asset;
    },
    async createReason(input) {
      const reason = createReason(input);
      this.reasons.push(reason);

      return reason;
    },
    async findActiveMember(familyId, userId) {
      return this.members.find((member) => member.familyId === familyId && member.userId === userId && member.status === 'active') ?? null;
    },
  };
}

interface MemoryFamilyRepository {
  families: Family[];
  members: FamilyMember[];
  assets: AssetType[];
  reasons: ReasonCode[];
  createFamily(input: Omit<Family, 'id'>): Promise<Family>;
  createMember(input: Omit<FamilyMember, 'id'>): Promise<FamilyMember>;
  createAsset(input: Omit<AssetType, 'id'>): Promise<AssetType>;
  createReason(input: Omit<ReasonCode, 'id'>): Promise<ReasonCode>;
  findActiveMember(familyId: string, userId: string): Promise<FamilyMember | null>;
}

function createNow() {
  return () => new Date('2026-01-01T00:00:00.000Z');
}

function createFamily(input: Omit<Family, 'id'>): Family {
  return { id: `family-${input.createdBy}`, ...input };
}

function createMember(input: Partial<Omit<FamilyMember, 'id'>> & Pick<FamilyMember, 'familyId' | 'userId'>): FamilyMember {
  return {
    id: `member-${input.familyId}-${input.userId}`,
    role: 'admin',
    status: 'active',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    ...input,
  };
}

function createAsset(input: Omit<AssetType, 'id'>): AssetType {
  return { id: `asset-${input.code}`, ...input };
}

function createReason(input: Omit<ReasonCode, 'id'>): ReasonCode {
  return { id: `reason-${input.eventType}`, ...input };
}
