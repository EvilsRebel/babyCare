import type {
  ApiClient,
  AppContext,
  AssetType,
  Balance,
  BalanceSummary,
  BalanceSummaryInput,
  Child,
  CreateAdjustmentInput,
  CreateEventInput,
  CreateEventResult,
  CreateFamilyInput,
  Family,
  ListEventsInput,
  ListReasonsInput,
  PagedResult,
  ReasonCode,
  RebuildBalanceInput,
  SaveAssetInput,
  SaveChildInput,
  SaveReasonInput,
  TrendInput,
  TrendResult,
  EventLog,
  LoginWithInviteCodeInput,
  LoginWithInviteCodeResult,
} from '@/types';

import type { CloudFunctionCaller } from './cloudFunctions';

export function createApiClient(caller: CloudFunctionCaller): ApiClient {
  return {
    loginWithInviteCode: (input: LoginWithInviteCodeInput) =>
      caller.callFunction<LoginWithInviteCodeResult>('authLoginWithInviteCode', input),
    getCurrentContext: () => caller.callFunction<AppContext>('familyGetCurrentContext'),
    createFamily: (input: CreateFamilyInput) => caller.callFunction<Family>('familyCreateFamily', input),
    saveChild: (input: SaveChildInput) => caller.callFunction<Child>('childrenSaveChild', input),
    listAssets: (familyId: string) => caller.callFunction<AssetType[]>('assetsListAssets', { familyId }),
    saveAsset: (input: SaveAssetInput) => caller.callFunction<AssetType>('assetsSaveAsset', input),
    listReasons: (input: ListReasonsInput) => caller.callFunction<ReasonCode[]>('reasonsListReasons', input),
    saveReason: (input: SaveReasonInput) => caller.callFunction<ReasonCode>('reasonsSaveReason', input),
    createEvent: (input: CreateEventInput) => caller.callFunction<CreateEventResult>('eventsCreateEvent', input),
    createAdjustment: (input: CreateAdjustmentInput) =>
      caller.callFunction<CreateEventResult>('eventsCreateAdjustment', input),
    listEvents: (input: ListEventsInput) => caller.callFunction<PagedResult<EventLog>>('eventsListEvents', input),
    getBalanceSummary: (input: BalanceSummaryInput) =>
      caller.callFunction<BalanceSummary>('balancesGetSummary', input),
    rebuildBalance: (input: RebuildBalanceInput) => caller.callFunction<Balance>('balancesRebuildBalance', input),
    getTrend: (input: TrendInput) => caller.callFunction<TrendResult>('statsGetTrend', input),
  };
}
