export type CloudFunctionName =
  | 'auth.loginWithInviteCode'
  | 'auth.loginWithWechat'
  | 'family.getCurrentContext'
  | 'family.createFamily'
  | 'children.saveChild'
  | 'assets.listAssets'
  | 'assets.saveAsset'
  | 'reasons.listReasons'
  | 'reasons.saveReason'
  | 'events.createEvent'
  | 'events.createAdjustment'
  | 'events.listEvents'
  | 'balances.getSummary'
  | 'balances.rebuildBalance'
  | 'stats.getTrend';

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
