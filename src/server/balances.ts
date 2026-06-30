import type { AssetType, Balance, BalanceSummary, BalanceTotals, Child, EventLog, FamilyMember, EventType } from '@/types';

import { assertFamilyMember } from './family';

export interface BalanceRepository {
  findActiveMember(familyId: string, userId: string): Promise<FamilyMember | null>;
  findActiveChild(familyId: string, childId?: string): Promise<Child | null>;
  listAssets(familyId: string): Promise<AssetType[]>;
  listBalances(familyId: string, childId: string): Promise<Balance[]>;
  listEventsForDay(familyId: string, childId: string, day: string): Promise<EventLog[]>;
}

interface CreateBalanceServiceOptions {
  repository: BalanceRepository;
  now: () => Date;
}

interface BalanceSummaryServiceInput {
  userId: string;
  familyId: string;
  childId?: string;
}

interface BalanceService {
  getSummary(input: BalanceSummaryServiceInput): Promise<BalanceSummary>;
}

interface HandlerInput<TInput> {
  userId: string;
  input: TInput;
}

interface BalanceSummaryHandlerInput {
  familyId: string;
  childId?: string;
}

export function createBalanceService(options: CreateBalanceServiceOptions): BalanceService {
  return {
    async getSummary(input: BalanceSummaryServiceInput): Promise<BalanceSummary> {
      await assertFamilyMember({ repository: options.repository, userId: input.userId, familyId: input.familyId });

      const child = await options.repository.findActiveChild(input.familyId, input.childId);

      if (!child) {
        return createEmptySummary(null);
      }

      const assets = await options.repository.listAssets(input.familyId);

      if (assets.length === 0) {
        return { ...createEmptySummary(child), assets };
      }

      const balances = await options.repository.listBalances(input.familyId, child.id);
      const events = await options.repository.listEventsForDay(input.familyId, child.id, formatDay(options.now()));

      return {
        child,
        assets,
        balances,
        totals: aggregateTotals(events),
      };
    },
  };
}

export function createBalanceSummaryHandler(service: Pick<BalanceService, 'getSummary'>) {
  return (request: HandlerInput<BalanceSummaryHandlerInput>): Promise<BalanceSummary> => {
    return service.getSummary({
      userId: request.userId,
      familyId: request.input.familyId,
      childId: request.input.childId,
    });
  };
}

function createEmptySummary(child: Child | null): BalanceSummary {
  return {
    child,
    assets: [],
    balances: [],
    totals: createEmptyTotals(),
  };
}

function createEmptyTotals(): BalanceTotals {
  return {
    rewardAmount: 0,
    penaltyAmount: 0,
    consumeAmount: 0,
    adjustmentAmount: 0,
  };
}

function aggregateTotals(events: EventLog[]): BalanceTotals {
  return events.reduce((totals, event) => addEventTotal(totals, event), createEmptyTotals());
}

function addEventTotal(totals: BalanceTotals, event: EventLog): BalanceTotals {
  return {
    ...totals,
    [getTotalKey(event.eventType)]: totals[getTotalKey(event.eventType)] + event.amount,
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

function formatDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}
