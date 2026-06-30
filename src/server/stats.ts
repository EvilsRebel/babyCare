import { calculateEventDelta } from '@/domain/events';
import type { BalanceTotals, EventLog, EventType, FamilyMember, TrendInput, TrendPoint, TrendResult, TrendTotals } from '@/types';

import { assertFamilyMember } from './family';

export class StatsRuleError extends Error {
  constructor(public readonly code: 'TREND_RANGE_TOO_LONG') {
    super(code);
  }
}

export interface StatsRepository {
  findActiveMember(familyId: string, userId: string): Promise<FamilyMember | null>;
  listTrendEvents(query: TrendInput): Promise<EventLog[]>;
}

interface CreateStatsServiceOptions {
  repository: StatsRepository;
}

interface TrendServiceInput extends TrendInput {
  userId: string;
}

interface StatsService {
  getTrend(input: TrendServiceInput): Promise<TrendResult>;
}

interface HandlerInput<TInput> {
  userId: string;
  input: TInput;
}

export function createStatsService(options: CreateStatsServiceOptions): StatsService {
  return {
    async getTrend(input: TrendServiceInput): Promise<TrendResult> {
      await assertFamilyMember({ repository: options.repository, userId: input.userId, familyId: input.familyId });
      assertTrendRange(input.startDate, input.endDate);

      const events = await options.repository.listTrendEvents({
        familyId: input.familyId,
        childId: input.childId,
        assetTypeId: input.assetTypeId,
        startDate: input.startDate,
        endDate: input.endDate,
      });

      return createTrendResult(events);
    },
  };
}

export function createTrendHandler(service: Pick<StatsService, 'getTrend'>) {
  return (request: HandlerInput<TrendInput>): Promise<TrendResult> => {
    return service.getTrend({
      userId: request.userId,
      familyId: request.input.familyId,
      childId: request.input.childId,
      assetTypeId: request.input.assetTypeId,
      startDate: request.input.startDate,
      endDate: request.input.endDate,
    });
  };
}

function assertTrendRange(startDate: string, endDate: string): void {
  const start = parseDate(startDate);
  const maxEnd = new Date(start);
  maxEnd.setMonth(maxEnd.getMonth() + 3);

  if (parseDate(endDate) > maxEnd) {
    throw new StatsRuleError('TREND_RANGE_TOO_LONG');
  }
}

function createTrendResult(events: EventLog[]): TrendResult {
  const sortedEvents = sortEventsByCreatedAt(events);
  const points = createTrendPoints(sortedEvents);

  return {
    points,
    totals: createTrendTotals(points),
  };
}

function createTrendPoints(events: EventLog[]): TrendPoint[] {
  let balance = 0;
  const pointsByDate = new Map<string, TrendPoint>();

  for (const event of events) {
    const date = formatDate(event.createdAt);
    const point = pointsByDate.get(date) ?? createEmptyPoint(date, balance);

    balance += calculateEventDelta({ eventType: event.eventType, direction: event.direction, amount: event.amount });
    point.balance = balance;
    point[getTotalKey(event.eventType)] += event.amount;
    pointsByDate.set(date, point);
  }

  return Array.from(pointsByDate.values());
}

function createTrendTotals(points: TrendPoint[]): TrendTotals {
  return points.reduce(
    (totals, point) => {
      return {
        rewardAmount: totals.rewardAmount + point.rewardAmount,
        penaltyAmount: totals.penaltyAmount + point.penaltyAmount,
        consumeAmount: totals.consumeAmount + point.consumeAmount,
        adjustmentAmount: totals.adjustmentAmount + point.adjustmentAmount,
        netChange: point.balance,
      };
    },
    { rewardAmount: 0, penaltyAmount: 0, consumeAmount: 0, adjustmentAmount: 0, netChange: 0 },
  );
}

function createEmptyPoint(date: string, balance: number): TrendPoint {
  return {
    date,
    balance,
    rewardAmount: 0,
    penaltyAmount: 0,
    consumeAmount: 0,
    adjustmentAmount: 0,
  };
}

function getTotalKey(eventType: EventType): keyof BalanceTotals {
  if (eventType === 'reward') {
    return 'rewardAmount';
  }

  if (eventType === 'penalty') {
    return 'penaltyAmount';
  }

  if (eventType === 'consume') {
    return 'consumeAmount';
  }

  return 'adjustmentAmount';
}

function sortEventsByCreatedAt(events: EventLog[]): EventLog[] {
  return [...events].sort((left, right) => left.createdAt.getTime() - right.createdAt.getTime());
}

function parseDate(date: string): Date {
  return new Date(`${date}T00:00:00.000Z`);
}

function formatDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}
