import { Button, Text } from 'react-native';
import { act, create, ReactTestInstance } from 'react-test-renderer';

import { ApiClientProvider } from '@/api';
import type { ApiClient, LoginResult } from '@/types';
import { LoginScreen } from './LoginScreen';

describe('LoginScreen', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    act(() => {
      jest.runOnlyPendingTimers();
    });
    jest.useRealTimers();
  });

  it('renders app intro and WeChat login entry', () => {
    const tree = renderLoginScreen();

    expect(findText(tree.root, '小朋友奖惩')).toHaveLength(1);
    expect(findText(tree.root, '用微信登录后记录奖励、惩罚、消费和余额。')).toHaveLength(1);
    expect(tree.root.findByProps({ title: '微信登录' })).toBeTruthy();
  });

  it('shows loading state while WeChat login is pending', () => {
    const apiClient = createFakeApiClient({
      loginWithWechat: jest.fn(() => new Promise<LoginResult>(() => undefined)),
    });
    const tree = renderLoginScreen(apiClient);
    const button = findButton(tree.root, '微信登录');

    act(() => {
      button.props.onPress();
    });

    expect(findText(tree.root, '登录中...')).toHaveLength(1);
    expect(tree.root.findByProps({ title: '微信登录' }).props.disabled).toBe(true);
  });

  it('notifies parent when WeChat login succeeds', async () => {
    const loginResult = createLoginResult();
    const apiClient = createFakeApiClient({ loginWithWechat: jest.fn().mockResolvedValue(loginResult) });
    const onLoginSuccess = jest.fn();
    const tree = renderLoginScreen(apiClient, onLoginSuccess);
    const button = findButton(tree.root, '微信登录');

    await act(async () => {
      await button.props.onPress();
    });

    expect(apiClient.loginWithWechat).toHaveBeenCalledTimes(1);
    expect(onLoginSuccess).toHaveBeenCalledWith(loginResult);
  });

  it('shows retry state when WeChat login fails', async () => {
    const apiClient = createFakeApiClient({ loginWithWechat: jest.fn().mockRejectedValue(new Error('network')) });
    const tree = renderLoginScreen(apiClient);
    const button = findButton(tree.root, '微信登录');

    await act(async () => {
      await button.props.onPress();
    });

    expect(findText(tree.root, '登录失败，请重试')).toHaveLength(1);
    expect(tree.root.findByProps({ title: '重新登录' })).toBeTruthy();
  });
});

function renderLoginScreen(apiClient = createFakeApiClient(), onLoginSuccess = jest.fn()) {
  return create(
    <ApiClientProvider apiClient={apiClient}>
      <LoginScreen onLoginSuccess={onLoginSuccess} />
    </ApiClientProvider>,
  );
}

function findButton(root: ReactTestInstance, title: string) {
  return root.findAllByType(Button).find((node) => node.props.title === title) as ReactTestInstance & {
    props: { onPress: () => Promise<void> };
  };
}

function findText(root: ReactTestInstance, text: string) {
  return root.findAllByType(Text).filter((node: ReactTestInstance) => node.props.children === text);
}

function createFakeApiClient(overrides: Partial<ApiClient> = {}): ApiClient {
  const fn = jest.fn().mockResolvedValue({});

  return {
    loginWithInviteCode: fn,
    loginWithWechat: fn,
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
    ...overrides,
  };
}

function createLoginResult(): LoginResult {
  return {
    user: {
      id: 'user-1',
      openId: 'openid-1',
      nickname: '家长',
      avatarUrl: 'https://example.com/avatar.png',
      defaultFamilyId: 'family-1',
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    },
    defaultFamilyId: 'family-1',
    needsOnboarding: false,
  };
}
