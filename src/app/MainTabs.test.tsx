import { create, ReactTestInstance } from 'react-test-renderer';
import { Button, Text } from 'react-native';

import { MainTabs } from './MainTabs';

const screens: Array<{ name: string; title: string; children?: () => JSX.Element }> = [];

jest.mock('@react-navigation/bottom-tabs', () => {
  const React = require('react');
  const { Text, View } = require('react-native');

  return {
    createBottomTabNavigator: () => ({
      Navigator: ({ children }: { children: JSX.Element[] }) => <View>{children}</View>,
      Screen: ({ name, options, children }: { name: string; options?: { title?: string }; children?: () => JSX.Element }) => {
        screens.push({ name, title: options?.title ?? '', children });

        return <Text>{options?.title}</Text>;
      },
    }),
  };
});

jest.mock('@/screens/SettingsScreen', () => {
  const React = require('react');
  const { Button } = require('react-native');

  return {
    SettingsScreen: ({ onSignOut }: { onSignOut: () => void }) => <Button title="设置页退出" onPress={onSignOut} />,
  };
});

describe('MainTabs', () => {
  beforeEach(() => {
    screens.length = 0;
  });

  it('includes settings tab in the bottom tab navigator', () => {
    const tree = create(<MainTabs onSignOut={jest.fn()} />);

    expect(screens.map((screen) => screen.name)).toEqual(['Home', 'Entry', 'Logs', 'Trend', 'Settings']);
    expect(findText(tree.root, '设置')).toHaveLength(1);
  });

  it('passes sign out action to settings screen', () => {
    const onSignOut = jest.fn();
    create(<MainTabs onSignOut={onSignOut} />);
    const settingsScreen = screens.find((screen) => screen.name === 'Settings');
    const settingsTree = create(settingsScreen!.children!());

    const button = settingsTree.root.findAllByType(Button)[0] as ReactTestInstance & { props: { onPress: () => void } };

    button.props.onPress();

    expect(onSignOut).toHaveBeenCalledTimes(1);
  });
});

function findText(root: ReactTestInstance, text: string) {
  return root.findAllByType(Text).filter((node: ReactTestInstance) => node.props.children === text);
}
