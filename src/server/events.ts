import { assertCanConsume, calculateEventDelta } from '@/domain/events';
import type {
  AssetSnapshot,
  AssetType,
  Balance,
  BalanceDirection,
  Child,
  CreateEventInput,
  CreateEventResult,
  EventLog,
  FamilyMember,
  ReasonCode,
  ReasonSnapshot,
} from '@/types';

import { assertFamilyMember, ServerError } from './family';

export interface EventRepository {
  findActiveMember(familyId: string, userId: string): Promise<FamilyMember | null>;
  findChild(familyId: string, childId: string): Promise<Child | null>;
  findAsset(familyId: string, assetTypeId: string): Promise<AssetType | null>;
  findReason(familyId: string, reasonCodeId: string): Promise<ReasonCode | null>;
  findBalance(familyId: string, childId: string, assetTypeId: string): Promise<Balance | null>;
  createEvent(input: Omit<EventLog, 'id'>): Promise<EventLog>;
  updateBalance(input: Omit<Balance, 'id'>): Promise<Balance>;
}

interface CreateEventServiceOptions {
  repository: EventRepository;
  now: () => Date;
}

interface CreateEventServiceInput extends CreateEventInput {
  userId: string;
}

interface EventService {
  createEvent(input: CreateEventServiceInput): Promise<CreateEventResult>;
}

interface HandlerInput<TInput> {
  userId: string;
  input: TInput;
}

export function createEventService(options: CreateEventServiceOptions): EventService {
  return {
    async createEvent(input: CreateEventServiceInput): Promise<CreateEventResult> {
      await assertFamilyMember({ repository: options.repository, userId: input.userId, familyId: input.familyId });

      const records = assertEventRecords({
        child: await options.repository.findChild(input.familyId, input.childId),
        asset: await options.repository.findAsset(input.familyId, input.assetTypeId),
        reason: await options.repository.findReason(input.familyId, input.reasonCodeId),
        input,
      });

      const balance = await options.repository.findBalance(input.familyId, input.childId, input.assetTypeId);
      const currentBalance = balance?.balance ?? 0;

      if (input.eventType === 'consume') {
        assertCanConsume({ currentBalance, amount: input.amount });
      }

      const delta = calculateEventDelta({ eventType: input.eventType, amount: input.amount });
      const now = options.now();
      const event = await options.repository.createEvent({
        familyId: input.familyId,
        childId: input.childId,
        assetTypeId: input.assetTypeId,
        assetSnapshot: createAssetSnapshot(records.asset),
        eventType: input.eventType,
        direction: createDirection(delta),
        amount: input.amount,
        reasonCodeId: input.reasonCodeId,
        reasonSnapshot: createReasonSnapshot(records.reason),
        note: input.note,
        createdBy: input.userId,
        createdAt: now,
      });
      const updatedBalance = await options.repository.updateBalance({
        familyId: input.familyId,
        childId: input.childId,
        assetTypeId: input.assetTypeId,
        balance: currentBalance + delta,
        updatedAt: now,
      });

      return { event, balance: updatedBalance };
    },
  };
}

export function createCreateEventHandler(service: Pick<EventService, 'createEvent'>) {
  return (request: HandlerInput<CreateEventInput>): Promise<CreateEventResult> => {
    return service.createEvent({
      userId: request.userId,
      familyId: request.input.familyId,
      childId: request.input.childId,
      assetTypeId: request.input.assetTypeId,
      eventType: request.input.eventType,
      reasonCodeId: request.input.reasonCodeId,
      amount: request.input.amount,
      note: request.input.note,
    });
  };
}

interface EventRecordInput {
  child: Child | null;
  asset: AssetType | null;
  reason: ReasonCode | null;
  input: CreateEventServiceInput;
}

function assertEventRecords(recordInput: EventRecordInput): EventRecordInput & {
  child: Child;
  asset: AssetType;
  reason: ReasonCode;
} {
  if (!recordInput.child || !recordInput.asset || !recordInput.reason) {
    throw new ServerError('VALIDATION_ERROR');
  }

  if (recordInput.reason.assetTypeId !== recordInput.input.assetTypeId || recordInput.reason.eventType !== recordInput.input.eventType) {
    throw new ServerError('VALIDATION_ERROR');
  }

  return recordInput as EventRecordInput & { child: Child; asset: AssetType; reason: ReasonCode };
}

function createAssetSnapshot(asset: AssetType): AssetSnapshot {
  return {
    id: asset.id,
    code: asset.code,
    name: asset.name,
    icon: asset.icon,
  };
}

function createReasonSnapshot(reason: ReasonCode): ReasonSnapshot {
  return {
    id: reason.id,
    eventType: reason.eventType,
    name: reason.name,
  };
}

function createDirection(delta: number): BalanceDirection {
  if (delta > 0) {
    return 'increase';
  }

  return 'decrease';
}
