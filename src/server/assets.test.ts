import type { AssetType, FamilyMember } from '@/types';
import { ServerError } from './family';
import { createAssetService, createListAssetsHandler, createSaveAssetHandler } from './assets';

describe('asset service', () => {
  it('lists assets in a family', async () => {
    const repository = createMemoryAssetRepository({
      members: [createMember({ familyId: 'family-1', userId: 'user-1' })],
      assets: [
        createAsset({ familyId: 'family-1', code: 'star', name: '星星' }),
        createAsset({ familyId: 'family-2', code: 'flower', name: '小红花' }),
      ],
    });
    const service = createAssetService({ repository, now: createNow() });

    const assets = await service.listAssets({ userId: 'user-1', familyId: 'family-1' });

    expect(assets.map((asset) => asset.code)).toEqual(['star']);
  });

  it('creates an asset with familyId', async () => {
    const repository = createMemoryAssetRepository({
      members: [createMember({ familyId: 'family-1', userId: 'user-1' })],
    });
    const service = createAssetService({ repository, now: createNow() });

    const asset = await service.saveAsset({
      userId: 'user-1',
      familyId: 'family-1',
      code: 'flower',
      name: '小红花',
      icon: 'flower',
      sortOrder: 2,
      status: 'active',
    });

    expect(asset).toEqual(
      expect.objectContaining({
        familyId: 'family-1',
        code: 'flower',
        name: '小红花',
        status: 'active',
      }),
    );
  });

  it('rejects duplicate asset code in the same family', async () => {
    const repository = createMemoryAssetRepository({
      members: [createMember({ familyId: 'family-1', userId: 'user-1' })],
      assets: [createAsset({ familyId: 'family-1', code: 'star', name: '星星' })],
    });
    const service = createAssetService({ repository, now: createNow() });

    await expect(
      service.saveAsset({
        userId: 'user-1',
        familyId: 'family-1',
        code: 'star',
        name: '重复星星',
        icon: 'star',
        sortOrder: 2,
        status: 'active',
      }),
    ).rejects.toThrow(new ServerError('VALIDATION_ERROR'));
  });

  it('allows the same asset code in different families', async () => {
    const repository = createMemoryAssetRepository({
      members: [createMember({ familyId: 'family-2', userId: 'user-2' })],
      assets: [createAsset({ familyId: 'family-1', code: 'star', name: '星星' })],
    });
    const service = createAssetService({ repository, now: createNow() });

    const asset = await service.saveAsset({
      userId: 'user-2',
      familyId: 'family-2',
      code: 'star',
      name: '另一个星星',
      icon: 'star',
      sortOrder: 1,
      status: 'active',
    });

    expect(asset.familyId).toBe('family-2');
  });

  it('rejects cross-family access before listing or saving', async () => {
    const repository = createMemoryAssetRepository({
      members: [createMember({ familyId: 'family-1', userId: 'user-1' })],
    });
    const service = createAssetService({ repository, now: createNow() });

    await expect(service.listAssets({ userId: 'user-1', familyId: 'family-2' })).rejects.toThrow(
      new ServerError('FORBIDDEN'),
    );
    await expect(
      service.saveAsset({
        userId: 'user-1',
        familyId: 'family-2',
        code: 'flower',
        name: '小红花',
        icon: 'flower',
        sortOrder: 1,
        status: 'active',
      }),
    ).rejects.toThrow(new ServerError('FORBIDDEN'));
  });
});

describe('asset handlers', () => {
  it('uses session userId for list and save handlers', async () => {
    const assets = [createAsset({ familyId: 'family-1', code: 'star', name: '星星' })];
    const service = {
      listAssets: jest.fn().mockResolvedValue(assets),
      saveAsset: jest.fn().mockResolvedValue(assets[0]),
    };

    await createListAssetsHandler(service)({ userId: 'session-user', input: { familyId: 'family-1' } });
    await createSaveAssetHandler(service)({
      userId: 'session-user',
      input: {
        familyId: 'family-1',
        code: 'star',
        name: '星星',
        icon: 'star',
        sortOrder: 1,
        status: 'active',
      },
    });

    expect(service.listAssets).toHaveBeenCalledWith({ userId: 'session-user', familyId: 'family-1' });
    expect(service.saveAsset).toHaveBeenCalledWith({
      userId: 'session-user',
      familyId: 'family-1',
      code: 'star',
      name: '星星',
      icon: 'star',
      sortOrder: 1,
      status: 'active',
    });
  });
});

function createMemoryAssetRepository(initial: Partial<MemoryAssetRepository> = {}): MemoryAssetRepository {
  return {
    assets: initial.assets ?? [],
    members: initial.members ?? [],
    async listAssets(familyId) {
      return this.assets.filter((asset) => asset.familyId === familyId);
    },
    async findByCode(familyId, code) {
      return this.assets.find((asset) => asset.familyId === familyId && asset.code === code) ?? null;
    },
    async saveAsset(input) {
      if (input.assetTypeId) {
        const existing = this.assets.find((asset) => asset.id === input.assetTypeId && asset.familyId === input.familyId);

        if (existing) {
          Object.assign(existing, {
            code: input.code,
            name: input.name,
            icon: input.icon,
            sortOrder: input.sortOrder,
            status: input.status,
            updatedAt: input.updatedAt,
          });

          return existing;
        }
      }

      const asset = createAsset({
        id: `asset-${this.assets.length + 1}`,
        familyId: input.familyId,
        code: input.code,
        name: input.name,
        icon: input.icon,
        sortOrder: input.sortOrder,
        status: input.status,
        createdAt: input.createdAt,
        updatedAt: input.updatedAt,
      });
      this.assets.push(asset);

      return asset;
    },
    async findActiveMember(familyId, userId) {
      return this.members.find((member) => member.familyId === familyId && member.userId === userId && member.status === 'active') ?? null;
    },
  };
}

interface MemoryAssetRepository {
  assets: AssetType[];
  members: FamilyMember[];
  listAssets(familyId: string): Promise<AssetType[]>;
  findByCode(familyId: string, code: string): Promise<AssetType | null>;
  saveAsset(input: {
    familyId: string;
    assetTypeId?: string;
    code: string;
    name: string;
    icon: string;
    sortOrder: number;
    status: 'active' | 'disabled';
    createdAt: Date;
    updatedAt: Date;
  }): Promise<AssetType>;
  findActiveMember(familyId: string, userId: string): Promise<FamilyMember | null>;
}

function createNow() {
  return () => new Date('2026-01-01T00:00:00.000Z');
}

function createAsset(input: Partial<AssetType> & Pick<AssetType, 'familyId' | 'code' | 'name'>): AssetType {
  return {
    id: `asset-${input.code}`,
    icon: input.code,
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
