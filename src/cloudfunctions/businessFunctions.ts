import { EventRuleError } from '@/domain/events';
import { createAssetService, createListAssetsHandler, createSaveAssetHandler } from '@/server/assets';
import { createBalanceRebuildHandler, createBalanceService, createBalanceSummaryHandler } from '@/server/balances';
import { createChildService, createSaveChildHandler } from '@/server/children';
import { createCreateAdjustmentHandler, createCreateEventHandler, createEventService, createListEventsHandler } from '@/server/events';
import { createFamilyService, ServerError } from '@/server/family';
import { createCreateFamilyHandler } from '@/server/familyHandler';
import { createListReasonsHandler, createReasonService, createSaveReasonHandler } from '@/server/reasons';
import { createStatsService, createTrendHandler, StatsRuleError } from '@/server/stats';
import type {
  AppContext,
  AssetType,
  Balance,
  BalanceSummaryInput,
  Child,
  CreateAdjustmentInput,
  CreateEventInput,
  EventLog,
  Family,
  FamilyMember,
  ListEventsInput,
  ListReasonsInput,
  ReasonCode,
  RebuildBalanceInput,
  SaveAssetInput,
  SaveChildInput,
  SaveReasonInput,
  TrendInput,
  User,
} from '@/types';

interface CloudBaseContext {
  TCB_UUID?: string;
  TCB_CUSTOM_USER_ID?: string;
  WX_OPENID?: string;
  uid?: string;
  openId?: string;
  OPENID?: string;
  FROM_OPENID?: string;
  environment?: CloudBaseContext;
  environ?: CloudBaseContext;
}

interface CreateBusinessMainOptions {
  db: CloudFunctionDb;
  now: () => Date;
  getCloudBaseContext: () => CloudBaseContext;
}

interface CloudFunctionDb {
  collections?: MemoryCollections;
  collection?<T = Record<string, any>>(name: string): CloudBaseCollection<T>;
}

interface MemoryCollections {
  users: Array<Record<string, any>>;
  families: Array<Record<string, any>>;
  family_members: Array<Record<string, any>>;
  invite_codes: Array<Record<string, any>>;
  children: Array<Record<string, any>>;
  asset_types: Array<Record<string, any>>;
  reason_codes: Array<Record<string, any>>;
  event_logs: Array<Record<string, any>>;
  balances: Array<Record<string, any>>;
}

interface CloudBaseCollection<T> {
  where(query: Record<string, any>): CloudBaseQuery<T>;
  doc(id: string): CloudBaseDocument;
  add(input: Record<string, any>): Promise<{ id?: string; _id?: string }>;
}

interface CloudBaseQuery<T> {
  get(): Promise<{ data: T[] }>;
}

interface CloudBaseDocument {
  update(input: Record<string, any>): Promise<{ updated?: number }>;
}

type HandlerFactory<TEvent, TResult> = (repository: BusinessRepository, options: CreateBusinessMainOptions) => (request: AuthenticatedEvent<TEvent>) => Promise<TResult>;

type AuthenticatedEvent<TEvent> = TEvent & { userId?: string };

export function createFamilyGetCurrentContextMain(options: CreateBusinessMainOptions) {
  return createBusinessMain(options, (repository) => async (request: AuthenticatedEvent<Record<string, never>>) => {
    const user = await repository.findUserByOpenId(getLoginIdentity(options.getCloudBaseContext()));

    if (!user) {
      throw { code: 'UNAUTHENTICATED', message: 'UNAUTHENTICATED' };
    }

    return repository.getCurrentContext(user);
  });
}

export function createFamilyCreateFamilyMain(options: CreateBusinessMainOptions) {
  return createBusinessMain(options, (repository) => {
    const service = createFamilyService({ repository, now: options.now });
    const handler = createCreateFamilyHandler(service);

    return (request: AuthenticatedEvent<{ name: string }>) => handler({ userId: request.userId as string, input: { name: request.name } });
  });
}

export function createChildrenSaveChildMain(options: CreateBusinessMainOptions) {
  return createBusinessMain(options, (repository) => {
    const service = createChildService({ repository, now: options.now });
    const handler = createSaveChildHandler(service);

    return (request: AuthenticatedEvent<SaveChildInput>) => handler({ userId: request.userId as string, input: request });
  });
}

export function createAssetsListAssetsMain(options: CreateBusinessMainOptions) {
  return createBusinessMain(options, (repository) => {
    const service = createAssetService({ repository, now: options.now });
    const handler = createListAssetsHandler(service);

    return (request: AuthenticatedEvent<{ familyId: string }>) => handler({ userId: request.userId as string, input: { familyId: request.familyId } });
  });
}

export function createAssetsSaveAssetMain(options: CreateBusinessMainOptions) {
  return createBusinessMain(options, (repository) => {
    const service = createAssetService({ repository, now: options.now });
    const handler = createSaveAssetHandler(service);

    return (request: AuthenticatedEvent<SaveAssetInput>) => handler({ userId: request.userId as string, input: request });
  });
}

export function createReasonsListReasonsMain(options: CreateBusinessMainOptions) {
  return createBusinessMain(options, (repository) => {
    const service = createReasonService({ repository, now: options.now });
    const handler = createListReasonsHandler(service);

    return (request: AuthenticatedEvent<ListReasonsInput>) => handler({ userId: request.userId as string, input: request });
  });
}

export function createReasonsSaveReasonMain(options: CreateBusinessMainOptions) {
  return createBusinessMain(options, (repository) => {
    const service = createReasonService({ repository, now: options.now });
    const handler = createSaveReasonHandler(service);

    return (request: AuthenticatedEvent<SaveReasonInput>) => handler({ userId: request.userId as string, input: request });
  });
}

export function createEventsCreateEventMain(options: CreateBusinessMainOptions) {
  return createBusinessMain(options, (repository) => {
    const service = createEventService({ repository, now: options.now });
    const handler = createCreateEventHandler(service);

    return (request: AuthenticatedEvent<CreateEventInput>) => handler({ userId: request.userId as string, input: request });
  });
}

export function createEventsCreateAdjustmentMain(options: CreateBusinessMainOptions) {
  return createBusinessMain(options, (repository) => {
    const service = createEventService({ repository, now: options.now });
    const handler = createCreateAdjustmentHandler(service);

    return (request: AuthenticatedEvent<CreateAdjustmentInput>) => handler({ userId: request.userId as string, input: request });
  });
}

export function createEventsListEventsMain(options: CreateBusinessMainOptions) {
  return createBusinessMain(options, (repository) => {
    const service = createEventService({ repository, now: options.now });
    const handler = createListEventsHandler(service);

    return (request: AuthenticatedEvent<ListEventsInput>) => handler({ userId: request.userId as string, input: request });
  });
}

export function createBalancesGetSummaryMain(options: CreateBusinessMainOptions) {
  return createBusinessMain(options, (repository) => {
    const service = createBalanceService({ repository, now: options.now });
    const handler = createBalanceSummaryHandler(service);

    return (request: AuthenticatedEvent<BalanceSummaryInput>) => handler({ userId: request.userId as string, input: request });
  });
}

export function createBalancesRebuildBalanceMain(options: CreateBusinessMainOptions) {
  return createBusinessMain(options, (repository) => {
    const service = createBalanceService({ repository, now: options.now });
    const handler = createBalanceRebuildHandler(service);

    return (request: AuthenticatedEvent<RebuildBalanceInput>) => handler({ userId: request.userId as string, input: request });
  });
}

export function createStatsGetTrendMain(options: CreateBusinessMainOptions) {
  return createBusinessMain(options, (repository) => {
    const service = createStatsService({ repository });
    const handler = createTrendHandler(service);

    return (request: AuthenticatedEvent<TrendInput>) => handler({ userId: request.userId as string, input: request });
  });
}

function createBusinessMain<TEvent extends Record<string, any>, TResult>(options: CreateBusinessMainOptions, createHandler: HandlerFactory<TEvent, TResult>) {
  const repository = createRepository(options.db);
  const handler = createHandler(repository, options);

  return async (event: TEvent): Promise<TResult> => {
    try {
      const user = await repository.findUserByOpenId(getLoginIdentity(options.getCloudBaseContext()));

      if (!user) {
        throw { code: 'UNAUTHENTICATED', message: 'UNAUTHENTICATED' };
      }

      return await handler({ ...event, userId: user.id });
    } catch (error) {
      throw toCloudFunctionError(error);
    }
  };
}

function createRepository(db: CloudFunctionDb): BusinessRepository {
  if (db.collections) {
    return new MemoryBusinessRepository(db.collections);
  }

  return new CloudBaseBusinessRepository(db);
}

function getLoginIdentity(context: CloudBaseContext): string {
  const parsedContext = context.environment ?? context.environ ?? context;
  const loginIdentity = parsedContext.TCB_UUID ?? parsedContext.TCB_CUSTOM_USER_ID ?? parsedContext.WX_OPENID ?? parsedContext.uid ?? parsedContext.openId ?? parsedContext.OPENID ?? parsedContext.FROM_OPENID;

  if (!loginIdentity) {
    throw { code: 'UNAUTHENTICATED', message: 'UNAUTHENTICATED' };
  }

  return loginIdentity;
}

function toCloudFunctionError(error: unknown): unknown {
  if (error instanceof ServerError || error instanceof EventRuleError || error instanceof StatsRuleError) {
    return { code: error.code, message: error.message };
  }

  return error;
}

abstract class BusinessRepository {
  abstract findUserByOpenId(openId: string): Promise<User | null>;
  abstract getCurrentContext(user: User): Promise<AppContext>;
  abstract createFamily(input: Omit<Family, 'id'>): Promise<Family>;
  abstract createMember(input: Omit<FamilyMember, 'id'>): Promise<FamilyMember>;
  abstract createAsset(input: Omit<AssetType, 'id'>): Promise<AssetType>;
  abstract createReason(input: Omit<ReasonCode, 'id'>): Promise<ReasonCode>;
  abstract findActiveMember(familyId: string, userId: string): Promise<FamilyMember | null>;
  abstract saveChild(input: SaveChildRepositoryInput): Promise<Child>;
  abstract listAssets(familyId: string): Promise<AssetType[]>;
  abstract findByCode(familyId: string, code: string): Promise<AssetType | null>;
  abstract saveAsset(input: SaveAssetRepositoryInput): Promise<AssetType>;
  abstract listReasons(query: ReasonQuery): Promise<ReasonCode[]>;
  abstract saveReason(input: SaveReasonRepositoryInput): Promise<ReasonCode>;
  abstract findChild(familyId: string, childId: string): Promise<Child | null>;
  abstract findAsset(familyId: string, assetTypeId: string): Promise<AssetType | null>;
  abstract findReason(familyId: string, reasonCodeId: string): Promise<ReasonCode | null>;
  abstract findBalance(familyId: string, childId: string, assetTypeId: string): Promise<Balance | null>;
  abstract findEvent(familyId: string, eventId: string): Promise<EventLog | null>;
  abstract listEvents(query: EventListQuery): Promise<EventLog[]>;
  abstract createEvent(input: Omit<EventLog, 'id'>): Promise<EventLog>;
  abstract updateBalance(input: Omit<Balance, 'id'>): Promise<Balance>;
  abstract findActiveChild(familyId: string, childId?: string): Promise<Child | null>;
  abstract listBalances(familyId: string, childId: string): Promise<Balance[]>;
  abstract listEventsForDay(familyId: string, childId: string, day: string): Promise<EventLog[]>;
  abstract listEventsForBalance(familyId: string, childId: string, assetTypeId: string): Promise<EventLog[]>;
  abstract listTrendEvents(query: TrendEventQuery): Promise<EventLog[]>;
}

interface SaveChildRepositoryInput {
  familyId: string;
  childId?: string;
  name: string;
  avatar: string;
  status: 'active' | 'disabled';
  createdAt: Date;
  updatedAt: Date;
}

interface SaveAssetRepositoryInput {
  familyId: string;
  assetTypeId?: string;
  code: string;
  name: string;
  icon: string;
  sortOrder: number;
  status: 'active' | 'disabled';
  createdAt: Date;
  updatedAt: Date;
}

interface ReasonQuery {
  familyId: string;
  assetTypeId?: string;
  eventType?: 'reward' | 'penalty' | 'consume';
  status?: 'active' | 'disabled';
}

interface SaveReasonRepositoryInput {
  familyId: string;
  reasonCodeId?: string;
  assetTypeId: string;
  eventType: 'reward' | 'penalty' | 'consume';
  name: string;
  defaultAmount: number;
  sortOrder: number;
  status: 'active' | 'disabled';
  createdAt: Date;
  updatedAt: Date;
}

interface EventListQuery {
  familyId: string;
  childId?: string;
  assetTypeId?: string;
  eventType?: EventLog['eventType'];
  startDate?: string;
  endDate?: string;
}

interface TrendEventQuery {
  familyId: string;
  childId: string;
  assetTypeId: string;
  startDate: string;
  endDate: string;
}

class MemoryBusinessRepository extends BusinessRepository {
  constructor(private readonly collections: MemoryCollections) {
    super();
  }

  async findUserByOpenId(openId: string): Promise<User | null> {
    return toUser(this.collections.users.find((user) => user.openId === openId) ?? null);
  }

  async getCurrentContext(user: User): Promise<AppContext> {
    const family = toFamily(this.collections.families.find((item) => getRecordId(item) === user.defaultFamilyId) ?? null);
    const child = toChild(this.collections.children.find((item) => item.familyId === user.defaultFamilyId && item.status === 'active') ?? null);
    const assets = this.collections.asset_types.filter((item) => item.familyId === user.defaultFamilyId).map(toAssetType);
    const balances = child ? this.collections.balances.filter((item) => item.familyId === user.defaultFamilyId && item.childId === child.id).map(toBalance) : [];

    return { user, family, child, assets, balances };
  }

  async createFamily(input: Omit<Family, 'id'>): Promise<Family> {
    const family = { id: `family-${this.collections.families.length + 1}`, _id: `family-${this.collections.families.length + 1}`, ...input };
    this.collections.families.push(family);

    return toFamily(family) as Family;
  }

  async createMember(input: Omit<FamilyMember, 'id'>): Promise<FamilyMember> {
    const member = { id: `member-${this.collections.family_members.length + 1}`, _id: `member-${this.collections.family_members.length + 1}`, ...input };
    this.collections.family_members.push(member);

    return toFamilyMember(member) as FamilyMember;
  }

  async createAsset(input: Omit<AssetType, 'id'>): Promise<AssetType> {
    const asset = { id: `asset-${this.collections.asset_types.length + 1}`, _id: `asset-${this.collections.asset_types.length + 1}`, ...input };
    this.collections.asset_types.push(asset);

    return toAssetType(asset);
  }

  async createReason(input: Omit<ReasonCode, 'id'>): Promise<ReasonCode> {
    const reason = { id: `reason-${this.collections.reason_codes.length + 1}`, _id: `reason-${this.collections.reason_codes.length + 1}`, ...input };
    this.collections.reason_codes.push(reason);

    return toReasonCode(reason);
  }

  async findActiveMember(familyId: string, userId: string): Promise<FamilyMember | null> {
    return toFamilyMember(this.collections.family_members.find((member) => member.familyId === familyId && member.userId === userId && member.status === 'active') ?? null);
  }

  async saveChild(input: SaveChildRepositoryInput): Promise<Child> {
    const existing = input.childId ? this.collections.children.find((child) => getRecordId(child) === input.childId && child.familyId === input.familyId) : undefined;

    if (existing) {
      Object.assign(existing, input, { id: getRecordId(existing) });
      return toChild(existing) as Child;
    }

    const child = { id: `child-${this.collections.children.length + 1}`, _id: `child-${this.collections.children.length + 1}`, ...input };
    this.collections.children.push(child);

    return toChild(child) as Child;
  }

  async listAssets(familyId: string): Promise<AssetType[]> {
    return this.collections.asset_types.filter((asset) => asset.familyId === familyId).map(toAssetType);
  }

  async findByCode(familyId: string, code: string): Promise<AssetType | null> {
    return toAssetTypeOrNull(this.collections.asset_types.find((asset) => asset.familyId === familyId && asset.code === code) ?? null);
  }

  async saveAsset(input: SaveAssetRepositoryInput): Promise<AssetType> {
    const existing = input.assetTypeId ? this.collections.asset_types.find((asset) => getRecordId(asset) === input.assetTypeId && asset.familyId === input.familyId) : undefined;

    if (existing) {
      Object.assign(existing, input, { id: getRecordId(existing) });
      return toAssetType(existing);
    }

    const asset = { id: `asset-${this.collections.asset_types.length + 1}`, _id: `asset-${this.collections.asset_types.length + 1}`, ...input };
    this.collections.asset_types.push(asset);

    return toAssetType(asset);
  }

  async listReasons(query: ReasonQuery): Promise<ReasonCode[]> {
    return this.collections.reason_codes.filter((reason) => matchesReason(reason, query)).map(toReasonCode);
  }

  async saveReason(input: SaveReasonRepositoryInput): Promise<ReasonCode> {
    const existing = input.reasonCodeId ? this.collections.reason_codes.find((reason) => getRecordId(reason) === input.reasonCodeId && reason.familyId === input.familyId) : undefined;

    if (existing) {
      Object.assign(existing, input, { id: getRecordId(existing) });
      return toReasonCode(existing);
    }

    const reason = { id: `reason-${this.collections.reason_codes.length + 1}`, _id: `reason-${this.collections.reason_codes.length + 1}`, ...input };
    this.collections.reason_codes.push(reason);

    return toReasonCode(reason);
  }

  async findChild(familyId: string, childId: string): Promise<Child | null> {
    return toChild(this.collections.children.find((child) => child.familyId === familyId && getRecordId(child) === childId && child.status === 'active') ?? null);
  }

  async findAsset(familyId: string, assetTypeId: string): Promise<AssetType | null> {
    return toAssetTypeOrNull(this.collections.asset_types.find((asset) => asset.familyId === familyId && getRecordId(asset) === assetTypeId && asset.status === 'active') ?? null);
  }

  async findReason(familyId: string, reasonCodeId: string): Promise<ReasonCode | null> {
    return toReasonCodeOrNull(this.collections.reason_codes.find((reason) => reason.familyId === familyId && getRecordId(reason) === reasonCodeId && reason.status === 'active') ?? null);
  }

  async findBalance(familyId: string, childId: string, assetTypeId: string): Promise<Balance | null> {
    return toBalanceOrNull(this.collections.balances.find((balance) => isSameBalance(balance, familyId, childId, assetTypeId)) ?? null);
  }

  async findEvent(familyId: string, eventId: string): Promise<EventLog | null> {
    return toEventLog(this.collections.event_logs.find((event) => event.familyId === familyId && getRecordId(event) === eventId) ?? null);
  }

  async listEvents(query: EventListQuery): Promise<EventLog[]> {
    return this.collections.event_logs.filter((event) => matchesEvent(event, query)).map(toEventLog).filter(isPresent);
  }

  async createEvent(input: Omit<EventLog, 'id'>): Promise<EventLog> {
    const event = { id: `event-${this.collections.event_logs.length + 1}`, _id: `event-${this.collections.event_logs.length + 1}`, ...input };
    this.collections.event_logs.push(event);

    return toEventLog(event) as EventLog;
  }

  async updateBalance(input: Omit<Balance, 'id'>): Promise<Balance> {
    const existing = this.collections.balances.find((balance) => isSameBalance(balance, input.familyId, input.childId, input.assetTypeId));

    if (existing) {
      Object.assign(existing, input, { id: getRecordId(existing) });
      return toBalance(existing);
    }

    const balance = { id: `balance-${this.collections.balances.length + 1}`, _id: `balance-${this.collections.balances.length + 1}`, ...input };
    this.collections.balances.push(balance);

    return toBalance(balance);
  }

  async findActiveChild(familyId: string, childId?: string): Promise<Child | null> {
    return toChild(this.collections.children.find((child) => child.familyId === familyId && child.status === 'active' && (!childId || getRecordId(child) === childId)) ?? null);
  }

  async listBalances(familyId: string, childId: string): Promise<Balance[]> {
    return this.collections.balances.filter((balance) => balance.familyId === familyId && balance.childId === childId).map(toBalance);
  }

  async listEventsForDay(familyId: string, childId: string, day: string): Promise<EventLog[]> {
    return this.collections.event_logs.filter((event) => event.familyId === familyId && event.childId === childId && toDate(event.createdAt).toISOString().startsWith(day)).map(toEventLog).filter(isPresent);
  }

  async listEventsForBalance(familyId: string, childId: string, assetTypeId: string): Promise<EventLog[]> {
    return this.collections.event_logs.filter((event) => isSameEventTarget(event, familyId, childId, assetTypeId)).map(toEventLog).filter(isPresent);
  }

  async listTrendEvents(query: TrendEventQuery): Promise<EventLog[]> {
    return this.collections.event_logs.filter((event) => matchesTrendEvent(event, query)).map(toEventLog).filter(isPresent);
  }
}

class CloudBaseBusinessRepository extends BusinessRepository {
  constructor(private readonly db: CloudFunctionDb) {
    super();
  }

  async findUserByOpenId(openId: string): Promise<User | null> {
    const { data } = await this.collection('users').where({ openId }).get();
    return toUser(data[0] ?? null);
  }

  async getCurrentContext(user: User): Promise<AppContext> {
    const [family, child, assets] = await Promise.all([
      this.findFamily(user.defaultFamilyId),
      this.findActiveChild(user.defaultFamilyId),
      this.listAssets(user.defaultFamilyId),
    ]);
    const balances = child ? await this.listBalances(user.defaultFamilyId, child.id) : [];

    return { user, family, child, assets, balances };
  }

  async createFamily(input: Omit<Family, 'id'>): Promise<Family> {
    return this.addWithId('families', input, toFamily);
  }

  async createMember(input: Omit<FamilyMember, 'id'>): Promise<FamilyMember> {
    return this.addWithId('family_members', input, toFamilyMember);
  }

  async createAsset(input: Omit<AssetType, 'id'>): Promise<AssetType> {
    return this.addWithId('asset_types', input, toAssetTypeOrNull);
  }

  async createReason(input: Omit<ReasonCode, 'id'>): Promise<ReasonCode> {
    return this.addWithId('reason_codes', input, toReasonCodeOrNull);
  }

  async findActiveMember(familyId: string, userId: string): Promise<FamilyMember | null> {
    const { data } = await this.collection('family_members').where({ familyId, userId, status: 'active' }).get();
    return toFamilyMember(data[0] ?? null);
  }

  async saveChild(input: SaveChildRepositoryInput): Promise<Child> {
    return this.saveWithOptionalId('children', input.childId, input.familyId, { ...input }, toChild);
  }

  async listAssets(familyId: string): Promise<AssetType[]> {
    const { data } = await this.collection('asset_types').where({ familyId }).get();
    return data.map(toAssetType);
  }

  async findByCode(familyId: string, code: string): Promise<AssetType | null> {
    const { data } = await this.collection('asset_types').where({ familyId, code }).get();
    return toAssetTypeOrNull(data[0] ?? null);
  }

  async saveAsset(input: SaveAssetRepositoryInput): Promise<AssetType> {
    return this.saveWithOptionalId('asset_types', input.assetTypeId, input.familyId, { ...input }, toAssetTypeOrNull);
  }

  async listReasons(query: ReasonQuery): Promise<ReasonCode[]> {
    const { data } = await this.collection('reason_codes').where(compactQuery({ ...query })).get();
    return data.map(toReasonCode);
  }

  async saveReason(input: SaveReasonRepositoryInput): Promise<ReasonCode> {
    return this.saveWithOptionalId('reason_codes', input.reasonCodeId, input.familyId, { ...input }, toReasonCodeOrNull);
  }

  async findChild(familyId: string, childId: string): Promise<Child | null> {
    const { data } = await this.collection('children').where({ familyId, id: childId, status: 'active' }).get();
    return toChild(data[0] ?? null);
  }

  async findAsset(familyId: string, assetTypeId: string): Promise<AssetType | null> {
    const { data } = await this.collection('asset_types').where({ familyId, id: assetTypeId, status: 'active' }).get();
    return toAssetTypeOrNull(data[0] ?? null);
  }

  async findReason(familyId: string, reasonCodeId: string): Promise<ReasonCode | null> {
    const { data } = await this.collection('reason_codes').where({ familyId, id: reasonCodeId, status: 'active' }).get();
    return toReasonCodeOrNull(data[0] ?? null);
  }

  async findBalance(familyId: string, childId: string, assetTypeId: string): Promise<Balance | null> {
    const { data } = await this.collection('balances').where({ familyId, childId, assetTypeId }).get();
    return toBalanceOrNull(data[0] ?? null);
  }

  async findEvent(familyId: string, eventId: string): Promise<EventLog | null> {
    const { data } = await this.collection('event_logs').where({ familyId, id: eventId }).get();
    return toEventLog(data[0] ?? null);
  }

  async listEvents(query: EventListQuery): Promise<EventLog[]> {
    const { data } = await this.collection('event_logs').where({ familyId: query.familyId }).get();
    return data.filter((event) => matchesEvent(event, query)).map(toEventLog).filter(isPresent);
  }

  async createEvent(input: Omit<EventLog, 'id'>): Promise<EventLog> {
    return this.addWithId('event_logs', input, toEventLog);
  }

  async updateBalance(input: Omit<Balance, 'id'>): Promise<Balance> {
    const existing = await this.findBalance(input.familyId, input.childId, input.assetTypeId);

    if (existing) {
      await this.collection('balances').doc(existing.id).update({ ...input, id: existing.id });
      return { ...input, id: existing.id };
    }

    return this.addWithId('balances', input, toBalanceOrNull);
  }

  async findActiveChild(familyId: string, childId?: string): Promise<Child | null> {
    const { data } = await this.collection('children').where(compactQuery({ familyId, id: childId, status: 'active' })).get();
    return toChild(data[0] ?? null);
  }

  async listBalances(familyId: string, childId: string): Promise<Balance[]> {
    const { data } = await this.collection('balances').where({ familyId, childId }).get();
    return data.map(toBalance);
  }

  async listEventsForDay(familyId: string, childId: string, day: string): Promise<EventLog[]> {
    const { data } = await this.collection('event_logs').where({ familyId, childId }).get();
    return data.filter((event) => toDate(event.createdAt).toISOString().startsWith(day)).map(toEventLog).filter(isPresent);
  }

  async listEventsForBalance(familyId: string, childId: string, assetTypeId: string): Promise<EventLog[]> {
    const { data } = await this.collection('event_logs').where({ familyId, childId, assetTypeId }).get();
    return data.map(toEventLog).filter(isPresent);
  }

  async listTrendEvents(query: TrendEventQuery): Promise<EventLog[]> {
    const { data } = await this.collection('event_logs').where({ familyId: query.familyId, childId: query.childId, assetTypeId: query.assetTypeId }).get();
    return data.filter((event) => matchesTrendEvent(event, query)).map(toEventLog).filter(isPresent);
  }

  private async findFamily(familyId: string): Promise<Family | null> {
    const { data } = await this.collection('families').where({ id: familyId }).get();
    return toFamily(data[0] ?? null);
  }

  private collection<T = Record<string, any>>(name: string): CloudBaseCollection<T> {
    if (!this.db.collection) {
      throw new Error('CLOUDBASE_DB_NOT_CONFIGURED');
    }

    return this.db.collection<T>(name);
  }

  private async addWithId<TResult>(collectionName: string, input: Record<string, any>, map: (record: Record<string, any> | null) => TResult | null): Promise<TResult> {
    const collection = this.collection(collectionName);
    const created = await collection.add(input);
    const id = created.id ?? created._id;

    if (!id) {
      throw new Error('DOCUMENT_CREATE_FAILED');
    }

    await collection.doc(id).update({ id });
    const result = map({ id, _id: id, ...input });

    if (!result) {
      throw new Error('DOCUMENT_MAP_FAILED');
    }

    return result;
  }

  private async saveWithOptionalId<TResult>(
    collectionName: string,
    recordId: string | undefined,
    familyId: string,
    input: Record<string, any>,
    map: (record: Record<string, any> | null) => TResult | null,
  ): Promise<TResult> {
    if (recordId) {
      await this.collection(collectionName).doc(recordId).update({ ...input, id: recordId });
      const result = map({ ...input, id: recordId, _id: recordId });

      if (!result) {
        throw new Error('DOCUMENT_MAP_FAILED');
      }

      return result;
    }

    return this.addWithId(collectionName, { ...input, familyId }, map);
  }
}

function compactQuery(input: Record<string, any>): Record<string, any> {
  return Object.fromEntries(Object.entries(input).filter(([, value]) => value !== undefined));
}

function matchesReason(reason: Record<string, any>, query: ReasonQuery): boolean {
  return (
    reason.familyId === query.familyId &&
    (!query.assetTypeId || reason.assetTypeId === query.assetTypeId) &&
    (!query.eventType || reason.eventType === query.eventType) &&
    (!query.status || reason.status === query.status)
  );
}

function matchesEvent(event: Record<string, any>, query: EventListQuery): boolean {
  const eventDate = toDate(event.createdAt).toISOString().slice(0, 10);

  return (
    event.familyId === query.familyId &&
    (!query.childId || event.childId === query.childId) &&
    (!query.assetTypeId || event.assetTypeId === query.assetTypeId) &&
    (!query.eventType || event.eventType === query.eventType) &&
    (!query.startDate || eventDate >= query.startDate) &&
    (!query.endDate || eventDate <= query.endDate)
  );
}

function matchesTrendEvent(event: Record<string, any>, query: TrendEventQuery): boolean {
  const eventDate = toDate(event.createdAt).toISOString().slice(0, 10);

  return isSameEventTarget(event, query.familyId, query.childId, query.assetTypeId) && eventDate >= query.startDate && eventDate <= query.endDate;
}

function isSameEventTarget(event: Record<string, any>, familyId: string, childId: string, assetTypeId: string): boolean {
  return event.familyId === familyId && event.childId === childId && event.assetTypeId === assetTypeId;
}

function isSameBalance(balance: Record<string, any>, familyId: string, childId: string, assetTypeId: string): boolean {
  return balance.familyId === familyId && balance.childId === childId && balance.assetTypeId === assetTypeId;
}

function toUser(input: Record<string, any> | null): User | null {
  if (!input) {
    return null;
  }

  return {
    id: input.id ?? input._id,
    openId: input.openId,
    nickname: input.nickname,
    avatarUrl: input.avatarUrl,
    defaultFamilyId: input.defaultFamilyId,
    createdAt: toDate(input.createdAt),
    updatedAt: toDate(input.updatedAt),
  };
}

function toFamily(input: Record<string, any> | null): Family | null {
  if (!input) {
    return null;
  }

  return {
    id: input.id ?? input._id,
    name: input.name,
    createdBy: input.createdBy,
    createdAt: toDate(input.createdAt),
    updatedAt: toDate(input.updatedAt),
  };
}

function toFamilyMember(input: Record<string, any> | null): FamilyMember | null {
  if (!input) {
    return null;
  }

  return {
    id: input.id ?? input._id,
    familyId: input.familyId,
    userId: input.userId,
    role: input.role,
    status: input.status,
    createdAt: toDate(input.createdAt),
  };
}

function toChild(input: Record<string, any> | null): Child | null {
  if (!input) {
    return null;
  }

  return {
    id: input.id ?? input._id,
    familyId: input.familyId,
    name: input.name,
    avatar: input.avatar,
    status: input.status,
    createdAt: toDate(input.createdAt),
    updatedAt: toDate(input.updatedAt),
  };
}

function toAssetType(input: Record<string, any>): AssetType {
  return {
    id: input.id ?? input._id,
    familyId: input.familyId,
    code: input.code,
    name: input.name,
    icon: input.icon,
    sortOrder: input.sortOrder,
    status: input.status,
    createdAt: toDate(input.createdAt),
    updatedAt: toDate(input.updatedAt),
  };
}

function toAssetTypeOrNull(input: Record<string, any> | null): AssetType | null {
  if (!input) {
    return null;
  }

  return toAssetType(input);
}

function toReasonCode(input: Record<string, any>): ReasonCode {
  return {
    id: input.id ?? input._id,
    familyId: input.familyId,
    assetTypeId: input.assetTypeId,
    eventType: input.eventType,
    name: input.name,
    defaultAmount: input.defaultAmount,
    sortOrder: input.sortOrder,
    status: input.status,
    createdAt: toDate(input.createdAt),
    updatedAt: toDate(input.updatedAt),
  };
}

function toReasonCodeOrNull(input: Record<string, any> | null): ReasonCode | null {
  if (!input) {
    return null;
  }

  return toReasonCode(input);
}

function toEventLog(input: Record<string, any> | null): EventLog | null {
  if (!input) {
    return null;
  }

  return {
    id: input.id ?? input._id,
    familyId: input.familyId,
    childId: input.childId,
    assetTypeId: input.assetTypeId,
    assetSnapshot: input.assetSnapshot,
    eventType: input.eventType,
    direction: input.direction,
    amount: input.amount,
    reasonCodeId: input.reasonCodeId,
    reasonSnapshot: input.reasonSnapshot,
    note: input.note,
    relatedEventId: input.relatedEventId,
    createdBy: input.createdBy,
    createdAt: toDate(input.createdAt),
  };
}

function toBalance(input: Record<string, any>): Balance {
  return {
    id: input.id ?? input._id,
    familyId: input.familyId,
    childId: input.childId,
    assetTypeId: input.assetTypeId,
    balance: input.balance,
    updatedAt: toDate(input.updatedAt),
  };
}

function toBalanceOrNull(input: Record<string, any> | null): Balance | null {
  if (!input) {
    return null;
  }

  return toBalance(input);
}

function toDate(value: Date | string): Date {
  if (value instanceof Date) {
    return value;
  }

  return new Date(value);
}

function getRecordId(input: Record<string, any>): string {
  const id = input.id ?? input._id;

  if (!id) {
    throw new Error('DOCUMENT_ID_MISSING');
  }

  return id;
}

function isPresent<T>(input: T | null): input is T {
  return input !== null;
}
