import { createApiClient } from './client';
import type { CloudFunctionCaller } from './cloudFunctions';

const unavailableCaller: CloudFunctionCaller = {
  async callFunction(): Promise<never> {
    throw new Error('CloudBase runtime is not configured');
  },
};

export const defaultApiClient = createApiClient(unavailableCaller);
