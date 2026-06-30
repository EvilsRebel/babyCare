import type { FamilyMember, ListReasonsInput, ReasonCode, RecordStatus, SaveReasonInput } from '@/types';

import { assertFamilyMember } from './family';

export interface ReasonRepository {
  listReasons(query: ReasonQuery): Promise<ReasonCode[]>;
  saveReason(input: SaveReasonRepositoryInput): Promise<ReasonCode>;
  findActiveMember(familyId: string, userId: string): Promise<FamilyMember | null>;
}

interface ReasonQuery extends ListReasonsInput {}

interface SaveReasonRepositoryInput extends Omit<SaveReasonServiceInput, 'userId' | 'defaultAmount'> {
  defaultAmount: number;
  createdAt: Date;
  updatedAt: Date;
}

interface CreateReasonServiceOptions {
  repository: ReasonRepository;
  now: () => Date;
}

interface ListReasonsServiceInput extends ListReasonsInput {
  userId: string;
}

interface SaveReasonServiceInput extends Omit<SaveReasonInput, 'defaultAmount'> {
  userId: string;
  defaultAmount?: number;
}

interface ReasonService {
  listReasons(input: ListReasonsServiceInput): Promise<ReasonCode[]>;
  saveReason(input: SaveReasonServiceInput): Promise<ReasonCode>;
}

interface HandlerInput<TInput> {
  userId: string;
  input: TInput;
}

export function createReasonService(options: CreateReasonServiceOptions): ReasonService {
  return {
    async listReasons(input: ListReasonsServiceInput): Promise<ReasonCode[]> {
      await assertFamilyMember({ repository: options.repository, userId: input.userId, familyId: input.familyId });

      return options.repository.listReasons({
        familyId: input.familyId,
        assetTypeId: input.assetTypeId,
        eventType: input.eventType,
        status: input.status,
      });
    },

    async saveReason(input: SaveReasonServiceInput): Promise<ReasonCode> {
      await assertFamilyMember({ repository: options.repository, userId: input.userId, familyId: input.familyId });

      const now = options.now();

      return options.repository.saveReason({
        familyId: input.familyId,
        reasonCodeId: input.reasonCodeId,
        assetTypeId: input.assetTypeId,
        eventType: input.eventType,
        name: input.name,
        defaultAmount: input.defaultAmount ?? 1,
        sortOrder: input.sortOrder,
        status: input.status,
        createdAt: now,
        updatedAt: now,
      });
    },
  };
}

export function createListReasonsHandler(service: Pick<ReasonService, 'listReasons'>) {
  return (request: HandlerInput<ListReasonsInput>): Promise<ReasonCode[]> => {
    return service.listReasons({
      userId: request.userId,
      familyId: request.input.familyId,
      assetTypeId: request.input.assetTypeId,
      eventType: request.input.eventType,
      status: request.input.status,
    });
  };
}

export function createSaveReasonHandler(service: Pick<ReasonService, 'saveReason'>) {
  return (request: HandlerInput<SaveReasonInput>): Promise<ReasonCode> => {
    return service.saveReason({
      userId: request.userId,
      familyId: request.input.familyId,
      reasonCodeId: request.input.reasonCodeId,
      assetTypeId: request.input.assetTypeId,
      eventType: request.input.eventType,
      name: request.input.name,
      defaultAmount: request.input.defaultAmount,
      sortOrder: request.input.sortOrder,
      status: request.input.status,
    });
  };
}
