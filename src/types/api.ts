import type {
  AssetType,
  Balance,
  BalanceSummary,
  Child,
  EventLog,
  EventType,
  Family,
  ReasonCode,
  RecordStatus,
  User,
  TrendResult,
} from './domain';

export interface LoginResult {
  user: User;
  defaultFamilyId?: string;
  needsOnboarding: boolean;
}

export interface AppContext {
  user: User;
  family: Family | null;
  child: Child | null;
  assets: AssetType[];
  balances: Balance[];
}

export interface CreateFamilyInput {
  name: string;
}

export interface SaveChildInput {
  familyId: string;
  childId?: string;
  name: string;
  avatar: string;
  status: RecordStatus;
}

export interface SaveAssetInput {
  familyId: string;
  assetTypeId?: string;
  code: string;
  name: string;
  icon: string;
  sortOrder: number;
  status: RecordStatus;
}

export interface ListReasonsInput {
  familyId: string;
  assetTypeId?: string;
  eventType?: EventType;
  status?: RecordStatus;
}

export interface SaveReasonInput {
  familyId: string;
  reasonCodeId?: string;
  assetTypeId: string;
  eventType: Exclude<EventType, 'adjustment'>;
  name: string;
  defaultAmount: number;
  sortOrder: number;
  status: RecordStatus;
}

export interface CreateEventInput {
  familyId: string;
  childId: string;
  assetTypeId: string;
  eventType: Exclude<EventType, 'adjustment'>;
  reasonCodeId: string;
  amount: number;
  note: string;
}

export interface CreateAdjustmentInput {
  familyId: string;
  relatedEventId: string;
  amount: number;
  note: string;
}

export interface ListEventsInput {
  familyId: string;
  childId?: string;
  assetTypeId?: string;
  eventType?: EventType;
  startDate?: string;
  endDate?: string;
  page: number;
  pageSize: number;
}

export interface BalanceSummaryInput {
  familyId: string;
  childId: string;
}

export interface TrendInput {
  familyId: string;
  childId: string;
  assetTypeId: string;
  startDate: string;
  endDate: string;
}

export interface CreateEventResult {
  event: EventLog;
  balance: Balance;
}

export interface PagedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface ApiClient {
  loginWithWechat(): Promise<LoginResult>;
  getCurrentContext(): Promise<AppContext>;
  createFamily(input: CreateFamilyInput): Promise<Family>;
  saveChild(input: SaveChildInput): Promise<Child>;
  listAssets(familyId: string): Promise<AssetType[]>;
  saveAsset(input: SaveAssetInput): Promise<AssetType>;
  listReasons(input: ListReasonsInput): Promise<ReasonCode[]>;
  saveReason(input: SaveReasonInput): Promise<ReasonCode>;
  createEvent(input: CreateEventInput): Promise<CreateEventResult>;
  createAdjustment(input: CreateAdjustmentInput): Promise<CreateEventResult>;
  listEvents(input: ListEventsInput): Promise<PagedResult<EventLog>>;
  getBalanceSummary(input: BalanceSummaryInput): Promise<BalanceSummary>;
  getTrend(input: TrendInput): Promise<TrendResult>;
}
