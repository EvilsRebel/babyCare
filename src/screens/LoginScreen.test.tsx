import { Button, Text, TextInput } from 'react-native';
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

  it('renders app intro and invite code login form', () => {
    const tree = renderLoginScreen();

    expect(findText(tree.root, '小朋友奖惩')).toHaveLength(1);
    expect(findText(tree.root, '输入家庭邀请码后记录奖励、惩罚、消费和余额。')).toHaveLength(1);
    expect(findInput(tree.root, '邀请码')).toBeTruthy();
    expect(findInput(tree.root, '昵称（可选）')).toBeTruthy();
    expect(tree.root.findByProps({ title: '进入家庭' })).toBeTruthy();
  });

  it('shows inline validation when invite code is empty', async () => {
    const apiClient = createFakeApiClient();
    const tree = renderLoginScreen(apiClient);
    const button = findButton(tree.root, '进入家庭');

    await act(async () => {
      await button.props.onPress();
    });

    expect(findText(tree.root, '请输入邀请码')).toHaveLength(1);
    expect(apiClient.loginWithInviteCode).not.toHaveBeenCalled();
  });

  it('shows loading state while invite login is pending', () => {
    const apiClient = createFakeApiClient({
      loginWithInviteCode: jest.fn(() => new Promise<LoginResult>(() => undefined)),
    });
    const tree = renderLoginScreen(apiClient);
    const inviteInput = findInput(tree.root, '邀请码');
    const button = findButton(tree.root, '进入家庭');

    act(() => {
      inviteInput.props.onChangeText('FAMILY2026');
    });
    act(() => {
      button.props.onPress();
    });

    expect(findText(tree.root, '登录中...')).toHaveLength(1);
    expect(tree.root.findByProps({ title: '进入家庭' }).props.disabled).toBe(true);
  });

  it('notifies parent when invite login succeeds', async () => {
    const loginResult = createLoginResult();
    const apiClient = createFakeApiClient({ loginWithInviteCode: jest.fn().mockResolvedValue(loginResult) });
    const onLoginSuccess = jest.fn();
    const tree = renderLoginScreen(apiClient, onLoginSuccess);

    act(() => {
      findInput(tree.root, '邀请码').props.onChangeText(' FAMILY2026 ');
    });
    act(() => {
      findInput(tree.root, '昵称（可选）').props.onChangeText(' 妈妈 ');
    });
    await act(async () => {
      await findButton(tree.root, '进入家庭').props.onPress();
    });

    expect(apiClient.loginWithInviteCode).toHaveBeenCalledWith({ inviteCode: 'FAMILY2026', displayName: '妈妈' });
    expect(onLoginSuccess).toHaveBeenCalledWith(loginResult);
  });

  it.each([
    ['INVITE_CODE_INVALID', '邀请码不存在'],
    ['INVITE_CODE_EXPIRED', '邀请码已过期'],
    ['INVITE_CODE_DISABLED', '邀请码已停用'],
    ['INVITE_CODE_LIMIT_REACHED', '邀请码使用次数已满'],
  ])('maps %s to inline error', async (code, message) => {
    const apiClient = createFakeApiClient({ loginWithInviteCode: jest.fn().mockRejectedValue({ code }) });
    const tree = renderLoginScreen(apiClient);

    act(() => {
      findInput(tree.root, '邀请码').props.onChangeText('FAMILY2026');
    });
    await act(async () => {
      await findButton(tree.root, '进入家庭').props.onPress();
    });

    expect(findText(tree.root, message)).toHaveLength(1);
    expect(tree.root.findByProps({ title: '重新进入' })).toBeTruthy();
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

function findInput(root: ReactTestInstance, placeholder: string) {
  return root.findAllByType(TextInput).find((node) => node.props.placeholder === placeholder) as ReactTestInstance & {
    props: { onChangeText: (value: string) => void };
  };
}

function findText(root: ReactTestInstance, text: string) {
  return root.findAllByType(Text).filter((node: ReactTestInstance) => node.props.children === text);
}

function createFakeApiClient(overrides: Partial<ApiClient> = {}): ApiClient {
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
    ...overrides,
  };
}

function createLoginResult(): LoginResult {
  return {
    user: {
      id: 'user-1',
      openId: 'invite:invite-1:1',
      nickname: '家长',
      avatarUrl: '',
      defaultFamilyId: 'family-1',
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    },
    defaultFamilyId: 'family-1',
    needsOnboarding: false,
  };
}
