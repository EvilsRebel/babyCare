import { Button } from 'react-native';
import { act, create, ReactTestInstance } from 'react-test-renderer';

import type { ApiClient } from '@/types';
import { ApiClientProvider, useApiClient } from './provider';

describe('ApiClientProvider', () => {
  let consoleErrorSpy: jest.SpyInstance;

  beforeEach(() => {
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  it('provides an ApiClient instance to screen components', () => {
    const apiClient = createFakeApiClient();
    const tree = create(
      <ApiClientProvider apiClient={apiClient}>
        <ExampleScreen />
      </ApiClientProvider>,
    );
    const button = tree.root.findByProps({ title: 'call api' }) as ReactTestInstance & {
      props: { onPress: () => void };
    };

    act(() => {
      button.props.onPress();
    });

    expect(apiClient.loginWithInviteCode).toHaveBeenCalledTimes(1);
  });

  it('throws when a screen uses ApiClient without provider', () => {
    expect(() => create(<ExampleScreen />)).toThrow('ApiClientProvider is missing');
  });
});

function ExampleScreen() {
  const apiClient = useApiClient();

  return <Button title="call api" onPress={() => void apiClient.loginWithInviteCode({ inviteCode: 'FAMILY2026' })} />;
}

function createFakeApiClient(): ApiClient {
  const fn = jest.fn().mockResolvedValue({});

  return {
    loginWithInviteCode: fn,
    getCurrentContext: fn,
    createFamily: fn,
    saveChild: fn,
    listAssets: fn,
    saveAsset: fn,
    listReasons: fn,
    saveReason: fn,
    createEvent: fn,
    createAdjustment: fn,
    listEvents: fn,
    getBalanceSummary: fn,
    rebuildBalance: fn,
    getTrend: fn,
  };
}
