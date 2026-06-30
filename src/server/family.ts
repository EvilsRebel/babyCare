import type { AssetType, Family, FamilyMember, ReasonCode, ReasonEventType } from '@/types';

export type ServerErrorCode = 'FORBIDDEN' | 'VALIDATION_ERROR';

export class ServerError extends Error {
  readonly code: ServerErrorCode;

  constructor(code: ServerErrorCode) {
    super(code);
    this.name = 'ServerError';
    this.code = code;
  }
}

export interface FamilyRepository {
  createFamily(input: Omit<Family, 'id'>): Promise<Family>;
  createMember(input: Omit<FamilyMember, 'id'>): Promise<FamilyMember>;
  createAsset(input: Omit<AssetType, 'id'>): Promise<AssetType>;
  createReason(input: Omit<ReasonCode, 'id'>): Promise<ReasonCode>;
  findActiveMember(familyId: string, userId: string): Promise<FamilyMember | null>;
}

interface CreateFamilyServiceOptions {
  repository: FamilyRepository;
  now: () => Date;
}

interface CreateFamilyInput {
  userId: string;
  name: string;
}

interface AssertFamilyMemberInput {
  repository: Pick<FamilyRepository, 'findActiveMember'>;
  userId: string;
  familyId: string;
}

interface GuardedHandlerInput<TInput extends { familyId: string }> {
  userId: string;
  input: TInput;
}

export function createFamilyService(options: CreateFamilyServiceOptions) {
  return {
    async createFamily(input: CreateFamilyInput): Promise<Family> {
      const createdAt = options.now();
      const family = await options.repository.createFamily({
        name: input.name,
        createdBy: input.userId,
        createdAt,
        updatedAt: createdAt,
      });

      await options.repository.createMember({
        familyId: family.id,
        userId: input.userId,
        role: 'admin',
        status: 'active',
        createdAt,
      });

      const asset = await options.repository.createAsset({
        familyId: family.id,
        code: 'star',
        name: '星星',
        icon: 'star',
        sortOrder: 1,
        status: 'active',
        createdAt,
        updatedAt: createdAt,
      });

      await Promise.all(createDefaultReasons(family.id, asset.id, createdAt).map((reason) => options.repository.createReason(reason)));

      return family;
    },
  };
}

export async function assertFamilyMember(input: AssertFamilyMemberInput): Promise<void> {
  const member = await input.repository.findActiveMember(input.familyId, input.userId);

  if (!member) {
    throw new ServerError('FORBIDDEN');
  }
}

export function requireFamilyMember<TInput extends { familyId: string }, TResult>(
  repository: Pick<FamilyRepository, 'findActiveMember'>,
  handler: (input: GuardedHandlerInput<TInput>) => Promise<TResult>,
) {
  return async (input: GuardedHandlerInput<TInput>): Promise<TResult> => {
    await assertFamilyMember({ repository, userId: input.userId, familyId: input.input.familyId });

    return handler(input);
  };
}

function createDefaultReasons(familyId: string, assetTypeId: string, createdAt: Date): Array<Omit<ReasonCode, 'id'>> {
  return [
    createDefaultReason({ familyId, assetTypeId, eventType: 'reward', name: '主动完成作业', sortOrder: 1, createdAt }),
    createDefaultReason({ familyId, assetTypeId, eventType: 'penalty', name: '没有按时完成任务', sortOrder: 2, createdAt }),
    createDefaultReason({ familyId, assetTypeId, eventType: 'consume', name: '兑换奖励', sortOrder: 3, createdAt }),
  ];
}

interface DefaultReasonInput {
  familyId: string;
  assetTypeId: string;
  eventType: ReasonEventType;
  name: string;
  sortOrder: number;
  createdAt: Date;
}

function createDefaultReason(input: DefaultReasonInput): Omit<ReasonCode, 'id'> {
  return {
    familyId: input.familyId,
    assetTypeId: input.assetTypeId,
    eventType: input.eventType,
    name: input.name,
    defaultAmount: 1,
    sortOrder: input.sortOrder,
    status: 'active',
    createdAt: input.createdAt,
    updatedAt: input.createdAt,
  };
}
