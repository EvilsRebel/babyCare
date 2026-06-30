import cloudbase from '@cloudbase/js-sdk';

import { createApiClient } from './client';
import { createCloudFunctionCaller } from './cloudFunctions';

let app: ReturnType<typeof cloudbase.init> | null = null;

function getCloudBaseApp() {
  if (!app) {
    app = cloudbase.init({
      env: 'kid-rewards-d4g5obllt044b249a',
    });
  }

  return app;
}

const defaultCaller = createCloudFunctionCaller({
  callFunction(input) {
    return getCloudBaseApp().callFunction({
      name: input.name,
      data: input.data as Record<string, unknown> | undefined,
    });
  },
});

export const defaultApiClient = createApiClient(defaultCaller);
