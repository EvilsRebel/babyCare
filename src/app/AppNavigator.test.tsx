import { act, create, ReactTestInstance } from 'react-test-renderer';
import { Text } from 'react-native';

import { AppNavigator } from './AppNavigator';

jest.mock('./AuthNavigator', () => {
  const React = require('react');
  const { Button, Text, View } = require('react-native');

  return {
    AuthNavigator: ({ onEnterApp }: { onEnterApp: () => void }) => (
      <View>
        <Text>auth-stack</Text>
        <Button title="进入应用（开发）" onPress={onEnterApp} />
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
  });

  it('switches to main tabs through the development entry', () => {
    const tree = renderNavigator();
    const enterAppButton = tree.root.findByProps({
      title: '进入应用（开发）',
    }) as ReactTestInstance & { props: { onPress: () => void } };

    act(() => {
      enterAppButton.props.onPress();
    });

    expect(findText(tree.root, 'main-tabs')).toHaveLength(1);
    expect(findText(tree.root, 'auth-stack')).toHaveLength(0);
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

function renderNavigator(initialSessionState?: 'auth' | 'main') {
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
