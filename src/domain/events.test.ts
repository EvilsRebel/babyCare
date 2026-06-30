import type { EventLog } from '@/types';
import {
  EventRuleError,
  assertCanConsume,
  assertPositiveAmount,
  buildAdjustmentInput,
  calculateEventDelta,
} from './events';

function createEvent(overrides: Partial<EventLog>): EventLog {
  return {
    id: 'event-1',
    familyId: 'family-1',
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
    amount: 2,
    reasonCodeId: 'reason-1',
    reasonSnapshot: {
      id: 'reason-1',
      eventType: 'reward',
      name: '整理房间',
    },
    note: '做得好',
    createdBy: 'user-1',
    createdAt: new Date('2026-01-02T00:00:00.000Z'),
    ...overrides,
  };
}

describe('event domain rules', () => {
  it('calculates positive delta for reward events', () => {
    expect(calculateEventDelta({ eventType: 'reward', amount: 2 })).toBe(2);
  });

  it('calculates negative delta for penalty events and allows negative balances', () => {
    const delta = calculateEventDelta({ eventType: 'penalty', amount: 2 });

    expect(delta).toBe(-2);
    expect(1 + delta).toBe(-1);
  });

  it('rejects consume events when balance is not enough', () => {
    expect(() => assertCanConsume({ currentBalance: 1, amount: 2 })).toThrow(
      new EventRuleError('INSUFFICIENT_BALANCE'),
    );
  });

  it('calculates negative delta for consume events when balance is enough', () => {
    assertCanConsume({ currentBalance: 3, amount: 2 });

    expect(calculateEventDelta({ eventType: 'consume', amount: 2 })).toBe(-2);
  });

  it('rejects zero or negative amounts', () => {
    expect(() => assertPositiveAmount(0)).toThrow(new EventRuleError('INVALID_AMOUNT'));
    expect(() => assertPositiveAmount(-1)).toThrow(new EventRuleError('INVALID_AMOUNT'));
  });

  it('builds a decrease adjustment input for reward events', () => {
    const originalEvent = createEvent({
      eventType: 'reward',
      direction: 'increase',
      amount: 3,
    });

    expect(buildAdjustmentInput({ originalEvent, amount: 2, note: '记错了' })).toEqual({
      familyId: 'family-1',
      childId: 'child-1',
      assetTypeId: 'asset-1',
      eventType: 'adjustment',
      direction: 'decrease',
      amount: 2,
      relatedEventId: 'event-1',
      note: '记错了',
    });
  });

  it('builds an increase adjustment input for penalty and consume events', () => {
    const penaltyEvent = createEvent({
      eventType: 'penalty',
      direction: 'decrease',
      amount: 3,
    });
    const consumeEvent = createEvent({
      eventType: 'consume',
      direction: 'decrease',
      amount: 3,
    });

    expect(buildAdjustmentInput({ originalEvent: penaltyEvent, amount: 2, note: '惩罚记错' }).direction).toBe(
      'increase',
    );
    expect(buildAdjustmentInput({ originalEvent: consumeEvent, amount: 2, note: '消费记错' }).direction).toBe(
      'increase',
    );
  });
});
