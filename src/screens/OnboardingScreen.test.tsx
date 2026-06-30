import { Button, Text, TextInput } from 'react-native';
import { act, create, ReactTestInstance } from 'react-test-renderer';

import { ApiClientProvider } from '@/api';
import type { ApiClient, Child } from '@/types';
import { OnboardingScreen } from './OnboardingScreen';

describe('OnboardingScreen', () => {
  it('guides users to create a child profile when no child exists', () => {
    const tree = renderOnboardingScreen();

    expect(findText(tree.root, '创建小朋友档案')).toHaveLength(1);
    expect(findText(tree.root, '当前还没有小朋友档案，请先填写姓名。')).toHaveLength(1);
  });

  it('saves child profile with inline name validation', async () => {
    const apiClient = createFakeApiClient();
    const tree = renderOnboardingScreen(apiClient);
    const input = findTextInput(tree.root);
    const saveButton = findButton(tree.root, '保存小朋友档案');

    await act(async () => {
      await saveButton.props.onPress();
    });

    expect(findText(tree.root, '小朋友姓名不能为空')).toHaveLength(1);
    expect(apiClient.saveChild).not.toHaveBeenCalled();

    act(() => {
      input.props.onChangeText('小朋友');
    });
    await act(async () => {
      await saveButton.props.onPress();
    });

    expect(apiClient.saveChild).toHaveBeenCalledWith({
      familyId: 'family-1',
      name: '小朋友',
      avatar: '#ffd166',
      status: 'active',
    });
  });
});

function renderOnboardingScreen(apiClient = createFakeApiClient()) {
  return create(
    <ApiClientProvider apiClient={apiClient}>
      <OnboardingScreen familyId="family-1" />
    </ApiClientProvider>,
  );
}

function findText(root: ReactTestInstance, text: string) {
  return root.findAllByType(Text).filter((node: ReactTestInstance) => node.props.children === text);
}

function findButton(root: ReactTestInstance, title: string) {
  return root.findAllByType(Button).find((node) => node.props.title === title) as ReactTestInstance & {
    props: { onPress: () => Promise<void> };
  };
}

function findTextInput(root: ReactTestInstance) {
  return root.findAllByType(TextInput)[0] as ReactTestInstance & {
    props: { onChangeText: (value: string) => void };
  };
}

function createFakeApiClient(overrides: Partial<ApiClient> = {}): ApiClient {
  const child: Child = {
    id: 'child-1',
    familyId: 'family-1',
    name: '小朋友',
    avatar: '#ffd166',
    status: 'active',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  };
  const fn = jest.fn().mockResolvedValue({});

  return {
    loginWithInviteCode: fn,
    loginWithWechat: fn,
    getCurrentContext: fn,
    createFamily: fn,
    saveChild: jest.fn().mockResolvedValue(child),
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
