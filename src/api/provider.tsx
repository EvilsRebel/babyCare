import { createContext, ReactNode, useContext } from 'react';

import type { ApiClient } from '@/types';

const ApiClientContext = createContext<ApiClient | null>(null);

interface ApiClientProviderProps {
  apiClient: ApiClient;
  children: ReactNode;
}

export function ApiClientProvider({ apiClient, children }: ApiClientProviderProps) {
  return <ApiClientContext.Provider value={apiClient}>{children}</ApiClientContext.Provider>;
}

export function useApiClient(): ApiClient {
  const apiClient = useContext(ApiClientContext);

  if (!apiClient) {
    throw new Error('ApiClientProvider is missing');
  }

  return apiClient;
}
