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
  LoginResult,
} from '@/types';

import type { CloudFunctionCaller } from './cloudFunctions';

export function createApiClient(caller: CloudFunctionCaller): ApiClient {
  return {
    loginWithInviteCode: (input: LoginWithInviteCodeInput) =>
      caller.callFunction<LoginWithInviteCodeResult>('auth.loginWithInviteCode', input),
    loginWithWechat: () => caller.callFunction<LoginResult>('auth.loginWithWechat'),
    getCurrentContext: () => caller.callFunction<AppContext>('family.getCurrentContext'),
    createFamily: (input: CreateFamilyInput) => caller.callFunction<Family>('family.createFamily', input),
    saveChild: (input: SaveChildInput) => caller.callFunction<Child>('children.saveChild', input),
    listAssets: (familyId: string) => caller.callFunction<AssetType[]>('assets.listAssets', { familyId }),
    saveAsset: (input: SaveAssetInput) => caller.callFunction<AssetType>('assets.saveAsset', input),
    listReasons: (input: ListReasonsInput) => caller.callFunction<ReasonCode[]>('reasons.listReasons', input),
    saveReason: (input: SaveReasonInput) => caller.callFunction<ReasonCode>('reasons.saveReason', input),
    createEvent: (input: CreateEventInput) => caller.callFunction<CreateEventResult>('events.createEvent', input),
    createAdjustment: (input: CreateAdjustmentInput) =>
      caller.callFunction<CreateEventResult>('events.createAdjustment', input),
    listEvents: (input: ListEventsInput) => caller.callFunction<PagedResult<EventLog>>('events.listEvents', input),
    getBalanceSummary: (input: BalanceSummaryInput) =>
      caller.callFunction<BalanceSummary>('balances.getSummary', input),
    rebuildBalance: (input: RebuildBalanceInput) => caller.callFunction<Balance>('balances.rebuildBalance', input),
    getTrend: (input: TrendInput) => caller.callFunction<TrendResult>('stats.getTrend', input),
  };
}
