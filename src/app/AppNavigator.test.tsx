import { act, create, ReactTestInstance } from 'react-test-renderer';
import { Button, Text } from 'react-native';

import { AppNavigator } from './AppNavigator';

jest.mock('./AuthNavigator', () => {
  const React = require('react');
  const { Button, Text, View } = require('react-native');

  function createLoginResult(overrides = {}) {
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
      ...overrides,
    };
  }

  return {
    AuthNavigator: ({ onLoginSuccess }: { onLoginSuccess: (result: unknown) => void }) => (
      <View>
        <Text>auth-stack</Text>
        <Button title="登录成功进入首页" onPress={() => onLoginSuccess(createLoginResult())} />
        <Button
          title="登录成功进入初始化"
          onPress={() =>
            onLoginSuccess(
              createLoginResult({
                defaultFamilyId: undefined,
                needsOnboarding: true,
              }),
            )
          }
        />
      </View>
    ),
  };
});

jest.mock('./MainTabs', () => {
  const React = require('react');
  const { Button, Text, View } = require('react-native');

  return {
    MainTabs: ({ onSignOut }: { onSignOut: () => void }) => (
      <View>
        <Text>main-tabs</Text>
        <Button title="退出到登录（开发）" onPress={onSignOut} />
      </View>
    ),
  };
});

jest.mock('@/screens/OnboardingScreen', () => {
  const React = require('react');
  const { Text, View } = require('react-native');

  return {
    OnboardingScreen: () => (
      <View>
        <Text>onboarding-flow</Text>
      </View>
    ),
  };
});

describe('AppNavigator', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
  });

  it('shows auth navigator by default after startup completes', () => {
    const tree = renderNavigator();

    expect(findText(tree.root, 'auth-stack')).toHaveLength(1);
    expect(findText(tree.root, 'main-tabs')).toHaveLength(0);
    expect(findText(tree.root, 'onboarding-flow')).toHaveLength(0);
  });

  it('switches to main tabs after login succeeds with a family', () => {
    const tree = renderNavigator();
    const loginButton = tree.root.findByProps({
      title: '登录成功进入首页',
    }) as ReactTestInstance & { props: { onPress: () => void } };

    act(() => {
      loginButton.props.onPress();
    });

    expect(findText(tree.root, 'main-tabs')).toHaveLength(1);
    expect(findText(tree.root, 'auth-stack')).toHaveLength(0);
    expect(findText(tree.root, 'onboarding-flow')).toHaveLength(0);
  });

  it('switches to onboarding when login succeeds without a family', () => {
    const tree = renderNavigator();
    const loginButton = tree.root.findByProps({
      title: '登录成功进入初始化',
    }) as ReactTestInstance & { props: { onPress: () => void } };

    act(() => {
      loginButton.props.onPress();
    });

    expect(findText(tree.root, 'onboarding-flow')).toHaveLength(1);
    expect(findText(tree.root, 'auth-stack')).toHaveLength(0);
    expect(findText(tree.root, 'main-tabs')).toHaveLength(0);
  });

  it('shows main tabs when bootstrapped with a signed-in session', () => {
    const tree = renderNavigator('main');

    expect(findText(tree.root, 'main-tabs')).toHaveLength(1);
    expect(findText(tree.root, 'auth-stack')).toHaveLength(0);
  });

  it('returns to auth navigator through the development sign-out entry', () => {
    const tree = renderNavigator('main');
    const signOutButton = tree.root.findByProps({
      title: '退出到登录（开发）',
    }) as ReactTestInstance & { props: { onPress: () => void } };

    act(() => {
      signOutButton.props.onPress();
    });

    expect(findText(tree.root, 'auth-stack')).toHaveLength(1);
    expect(findText(tree.root, 'main-tabs')).toHaveLength(0);
  });
});

function renderNavigator(initialSessionState?: 'auth' | 'onboarding' | 'main') {
  let tree: ReturnType<typeof create>;

  act(() => {
    tree = create(<AppNavigator initialSessionState={initialSessionState} />);
  });

  act(() => {
    jest.runAllTimers();
  });

  return tree!;
}

function findText(root: ReactTestInstance, text: string) {
  return root
    .findAllByType(Text)
    .filter((node: ReactTestInstance) => node.props.children === text);
}
