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
  /** 当前登录用户 */
  user: User;
  /** 默认家庭 ID */
  defaultFamilyId?: string;
  /** 是否需要完成初始化引导 */
  needsOnboarding: boolean;
}

export interface LoginWithInviteCodeInput {
  /** 邀请码明文 */
  inviteCode: string;
  /** 用户展示昵称 */
  displayName?: string;
}

export type LoginWithInviteCodeResult = LoginResult;

export interface AppContext {
  /** 当前登录用户 */
  user: User;
  /** 当前家庭，未初始化时为空 */
  family: Family | null;
  /** 当前小朋友，未初始化时为空 */
  child: Child | null;
  /** 当前家庭下的资产类型列表 */
  assets: AssetType[];
  /** 当前家庭下的余额列表 */
  balances: Balance[];
}

export interface CreateFamilyInput {
  /** 家庭名称 */
  name: string;
}

export interface SaveChildInput {
  /** 所属家庭 ID */
  familyId: string;
  /** 小朋友 ID，编辑时传入 */
  childId?: string;
  /** 小朋友名称 */
  name: string;
  /** 小朋友头像标识或地址 */
  avatar: string;
  /** 记录状态 */
  status: RecordStatus;
}

export interface SaveAssetInput {
  /** 所属家庭 ID */
  familyId: string;
  /** 资产类型 ID，编辑时传入 */
  assetTypeId?: string;
  /** 资产类型编码 */
  code: string;
  /** 资产类型名称 */
  name: string;
  /** 资产图标标识 */
  icon: string;
  /** 排序序号 */
  sortOrder: number;
  /** 记录状态 */
  status: RecordStatus;
}

export interface ListReasonsInput {
  /** 所属家庭 ID */
  familyId: string;
  /** 资产类型 ID，不传表示全部 */
  assetTypeId?: string;
  /** 事件类型，不传表示全部 */
  eventType?: EventType;
  /** 记录状态，不传表示全部 */
  status?: RecordStatus;
}

export interface SaveReasonInput {
  /** 所属家庭 ID */
  familyId: string;
  /** 原因编码 ID，编辑时传入 */
  reasonCodeId?: string;
  /** 关联资产类型 ID */
  assetTypeId: string;
  /** 适用事件类型，不允许 adjustment */
  eventType: Exclude<EventType, 'adjustment'>;
  /** 原因名称 */
  name: string;
  /** 默认金额 */
  defaultAmount: number;
  /** 排序序号 */
  sortOrder: number;
  /** 记录状态 */
  status: RecordStatus;
}

export interface CreateEventInput {
  /** 所属家庭 ID */
  familyId: string;
  /** 所属小朋友 ID */
  childId: string;
  /** 关联资产类型 ID */
  assetTypeId: string;
  /** 事件类型，不允许 adjustment */
  eventType: Exclude<EventType, 'adjustment'>;
  /** 原因编码 ID */
  reasonCodeId: string;
  /** 事件金额，使用正数语义 */
  amount: number;
  /** 备注 */
  note: string;
}

export interface CreateAdjustmentInput {
  /** 所属家庭 ID */
  familyId: string;
  /** 被修正的原事件 ID */
  relatedEventId: string;
  /** 修正金额，使用正数语义 */
  amount: number;
  /** 修正备注 */
  note: string;
}

export interface ListEventsInput {
  /** 所属家庭 ID */
  familyId: string;
  /** 小朋友 ID，不传表示全部 */
  childId?: string;
  /** 资产类型 ID，不传表示全部 */
  assetTypeId?: string;
  /** 事件类型，不传表示全部 */
  eventType?: EventType;
  /** 开始日期，格式为 YYYY-MM-DD */
  startDate?: string;
  /** 结束日期，格式为 YYYY-MM-DD */
  endDate?: string;
  /** 页码，从 1 开始 */
  page: number;
  /** 每页条数 */
  pageSize: number;
}

export interface BalanceSummaryInput {
  /** 所属家庭 ID */
  familyId: string;
  /** 小朋友 ID */
  childId: string;
}

export interface RebuildBalanceInput {
  /** 所属家庭 ID */
  familyId: string;
  /** 小朋友 ID */
  childId: string;
  /** 资产类型 ID */
  assetTypeId: string;
}

export interface TrendInput {
  /** 所属家庭 ID */
  familyId: string;
  /** 小朋友 ID */
  childId: string;
  /** 资产类型 ID */
  assetTypeId: string;
  /** 开始日期，格式为 YYYY-MM-DD */
  startDate: string;
  /** 结束日期，格式为 YYYY-MM-DD */
  endDate: string;
}

export interface CreateEventResult {
  /** 新创建的事件日志 */
  event: EventLog;
  /** 事件创建后的余额快照 */
  balance: Balance;
}

export interface PagedResult<T> {
  /** 当前页数据列表 */
  items: T[];
  /** 总记录数 */
  total: number;
  /** 当前页码 */
  page: number;
  /** 每页条数 */
  pageSize: number;
}

export interface ApiClient {
  /** 使用邀请码完成登录 */
  loginWithInviteCode(input: LoginWithInviteCodeInput): Promise<LoginWithInviteCodeResult>;
  /** 使用微信完成登录 */
  loginWithWechat(): Promise<LoginResult>;
  /** 获取当前应用上下文 */
  getCurrentContext(): Promise<AppContext>;
  /** 创建家庭 */
  createFamily(input: CreateFamilyInput): Promise<Family>;
  /** 创建或更新小朋友 */
  saveChild(input: SaveChildInput): Promise<Child>;
  /** 查询家庭下的资产类型列表 */
  listAssets(familyId: string): Promise<AssetType[]>;
  /** 创建或更新资产类型 */
  saveAsset(input: SaveAssetInput): Promise<AssetType>;
  /** 查询原因编码列表 */
  listReasons(input: ListReasonsInput): Promise<ReasonCode[]>;
  /** 创建或更新原因编码 */
  saveReason(input: SaveReasonInput): Promise<ReasonCode>;
  /** 创建普通事件 */
  createEvent(input: CreateEventInput): Promise<CreateEventResult>;
  /** 创建修正事件 */
  createAdjustment(input: CreateAdjustmentInput): Promise<CreateEventResult>;
  /** 查询事件日志列表 */
  listEvents(input: ListEventsInput): Promise<PagedResult<EventLog>>;
  /** 查询余额汇总 */
  getBalanceSummary(input: BalanceSummaryInput): Promise<BalanceSummary>;
  /** 重算单个资产余额 */
  rebuildBalance(input: RebuildBalanceInput): Promise<Balance>;
  /** 查询趋势数据 */
  getTrend(input: TrendInput): Promise<TrendResult>;
}
