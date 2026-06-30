import type { BalanceDirection, EventLog, EventType } from '@/types';

export type EventRuleErrorCode = 'INVALID_AMOUNT' | 'INSUFFICIENT_BALANCE' | 'ADJUSTMENT_NOTE_REQUIRED';

export class EventRuleError extends Error {
  readonly code: EventRuleErrorCode;

  constructor(code: EventRuleErrorCode) {
    super(code);
    this.name = 'EventRuleError';
    this.code = code;
  }
}

export interface CalculateEventDeltaInput {
  eventType: EventType;
  amount: number;
  direction?: BalanceDirection;
}

export interface ConsumeValidationInput {
  currentBalance: number;
  amount: number;
}

export interface BuildAdjustmentInput {
  originalEvent: EventLog;
  amount: number;
  note: string;
}

export interface AdjustmentEventInput {
  familyId: string;
  childId: string;
  assetTypeId: string;
  eventType: 'adjustment';
  direction: BalanceDirection;
  amount: number;
  relatedEventId: string;
  note: string;
}

export function assertPositiveAmount(amount: number): void {
  if (amount <= 0) {
    throw new EventRuleError('INVALID_AMOUNT');
  }
}

export function calculateEventDelta(input: CalculateEventDeltaInput): number {
  assertPositiveAmount(input.amount);

  if (input.eventType === 'reward') {
    return input.amount;
  }

  if (input.eventType === 'adjustment') {
    return calculateDirectedDelta(input.direction, input.amount);
  }

  return -input.amount;
}

export function assertCanConsume(input: ConsumeValidationInput): void {
  assertPositiveAmount(input.amount);

  if (input.currentBalance < input.amount) {
    throw new EventRuleError('INSUFFICIENT_BALANCE');
  }
}

export function buildAdjustmentInput(input: BuildAdjustmentInput): AdjustmentEventInput {
  assertPositiveAmount(input.amount);
  assertAdjustmentNote(input.note);

  return {
    familyId: input.originalEvent.familyId,
    childId: input.originalEvent.childId,
    assetTypeId: input.originalEvent.assetTypeId,
    eventType: 'adjustment',
    direction: reverseDirection(input.originalEvent.direction),
    amount: input.amount,
    relatedEventId: input.originalEvent.id,
    note: input.note,
  };
}

function calculateDirectedDelta(direction: BalanceDirection | undefined, amount: number): number {
  if (direction === 'increase') {
    return amount;
  }

  return -amount;
}

function reverseDirection(direction: BalanceDirection): BalanceDirection {
  if (direction === 'increase') {
    return 'decrease';
  }

  return 'increase';
}

function assertAdjustmentNote(note: string): void {
  if (note.trim().length === 0) {
    throw new EventRuleError('ADJUSTMENT_NOTE_REQUIRED');
  }
}
