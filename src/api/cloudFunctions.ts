export type CloudFunctionName =
  | 'authLoginWithInviteCode'
  | 'familyGetCurrentContext'
  | 'familyCreateFamily'
  | 'childrenSaveChild'
  | 'assetsListAssets'
  | 'assetsSaveAsset'
  | 'reasonsListReasons'
  | 'reasonsSaveReason'
  | 'eventsCreateEvent'
  | 'eventsCreateAdjustment'
  | 'eventsListEvents'
  | 'balancesGetSummary'
  | 'balancesRebuildBalance'
  | 'statsGetTrend';

export interface CloudFunctionCaller {
  callFunction<TResponse>(name: CloudFunctionName, data?: unknown): Promise<TResponse>;
}

export interface CloudFunctionRuntime {
  callFunction(input: { name: CloudFunctionName; data?: unknown }): Promise<{ result: unknown }>;
}

export function createCloudFunctionCaller(runtime: CloudFunctionRuntime): CloudFunctionCaller {
  return {
    async callFunction<TResponse>(name: CloudFunctionName, data?: unknown): Promise<TResponse> {
      const response = await runtime.callFunction({ name, data });

      return response.result as TResponse;
    },
  };
}
