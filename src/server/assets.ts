import type { AssetType, FamilyMember, RecordStatus, SaveAssetInput } from '@/types';

import { assertFamilyMember, ServerError } from './family';

export interface AssetRepository {
  listAssets(familyId: string): Promise<AssetType[]>;
  findByCode(familyId: string, code: string): Promise<AssetType | null>;
  saveAsset(input: {
    familyId: string;
    assetTypeId?: string;
    code: string;
    name: string;
    icon: string;
    sortOrder: number;
    status: RecordStatus;
    createdAt: Date;
    updatedAt: Date;
  }): Promise<AssetType>;
  findActiveMember(familyId: string, userId: string): Promise<FamilyMember | null>;
}

interface CreateAssetServiceOptions {
  repository: AssetRepository;
  now: () => Date;
}

interface ListAssetsInput {
  userId: string;
  familyId: string;
}

interface SaveAssetServiceInput extends SaveAssetInput {
  userId: string;
}

interface AssetService {
  listAssets(input: ListAssetsInput): Promise<AssetType[]>;
  saveAsset(input: SaveAssetServiceInput): Promise<AssetType>;
}

interface HandlerInput<TInput> {
  userId: string;
  input: TInput;
}

export function createAssetService(options: CreateAssetServiceOptions): AssetService {
  return {
    async listAssets(input: ListAssetsInput): Promise<AssetType[]> {
      await assertFamilyMember({ repository: options.repository, userId: input.userId, familyId: input.familyId });

      return options.repository.listAssets(input.familyId);
    },

    async saveAsset(input: SaveAssetServiceInput): Promise<AssetType> {
      await assertFamilyMember({ repository: options.repository, userId: input.userId, familyId: input.familyId });
      await assertUniqueAssetCode(options.repository, input);

      const now = options.now();

      return options.repository.saveAsset({
        familyId: input.familyId,
        assetTypeId: input.assetTypeId,
        code: input.code,
        name: input.name,
        icon: input.icon,
        sortOrder: input.sortOrder,
        status: input.status,
        createdAt: now,
        updatedAt: now,
      });
    },
  };
}

export function createListAssetsHandler(service: Pick<AssetService, 'listAssets'>) {
  return (request: HandlerInput<{ familyId: string }>): Promise<AssetType[]> => {
    return service.listAssets({ userId: request.userId, familyId: request.input.familyId });
  };
}

export function createSaveAssetHandler(service: Pick<AssetService, 'saveAsset'>) {
  return (request: HandlerInput<SaveAssetInput>): Promise<AssetType> => {
    return service.saveAsset({
      userId: request.userId,
      familyId: request.input.familyId,
      assetTypeId: request.input.assetTypeId,
      code: request.input.code,
      name: request.input.name,
      icon: request.input.icon,
      sortOrder: request.input.sortOrder,
      status: request.input.status,
    });
  };
}

async function assertUniqueAssetCode(repository: AssetRepository, input: SaveAssetServiceInput): Promise<void> {
  const existing = await repository.findByCode(input.familyId, input.code);

  if (existing && existing.id !== input.assetTypeId) {
    throw new ServerError('VALIDATION_ERROR');
  }
}
