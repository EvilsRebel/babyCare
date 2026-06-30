import { Button, Text, TextInput } from 'react-native';
import { act, create, ReactTestInstance } from 'react-test-renderer';

import { ApiClientProvider } from '@/api';
import type { ApiClient, AssetType, Child, FamilyMemberRole, ReasonCode } from '@/types';
import { SettingsScreen } from './SettingsScreen';

describe('SettingsScreen', () => {
  it('shows family name and current member role', async () => {
    const tree = renderSettingsScreen(createFakeApiClient(), createChild(), '快乐一家', 'admin');

    await act(async () => undefined);

    expect(findText(tree.root, '家庭：快乐一家')).toHaveLength(1);
    expect(findText(tree.root, '当前角色：管理员')).toHaveLength(1);
  });

  it('shows current child edit area', async () => {
    const tree = renderSettingsScreen();

    await act(async () => undefined);

    expect(findText(tree.root, '当前小朋友')).toHaveLength(1);
    expect(findText(tree.root, '编辑小朋友姓名')).toHaveLength(1);
  });

  it('saves edited child name', async () => {
    const apiClient = createFakeApiClient();
    const child = createChild({ name: '旧名字' });
    const tree = renderSettingsScreen(apiClient, child);
    const input = findTextInput(tree.root);
    const saveButton = findButton(tree.root, '保存小朋友');

    act(() => {
      input.props.onChangeText('新名字');
    });
    await act(async () => {
      await saveButton.props.onPress();
    });

    expect(apiClient.saveChild).toHaveBeenCalledWith({
      familyId: 'family-1',
      childId: 'child-1',
      name: '新名字',
      avatar: '#ffd166',
      status: 'active',
    });
  });

  it('shows asset management and saves a new asset', async () => {
    const apiClient = createFakeApiClient();
    const tree = renderSettingsScreen(apiClient);
    const assetNameInput = findTextInputByPlaceholder(tree.root, '资产名称');
    const assetCodeInput = findTextInputByPlaceholder(tree.root, '资产编码');
    const saveButton = findButton(tree.root, '保存资产');

    expect(findText(tree.root, '资产类型管理')).toHaveLength(1);

    act(() => {
      assetNameInput.props.onChangeText('小红花');
      assetCodeInput.props.onChangeText('flower');
    });
    await act(async () => {
      await saveButton.props.onPress();
    });

    expect(apiClient.saveAsset).toHaveBeenCalledWith({
      familyId: 'family-1',
      code: 'flower',
      name: '小红花',
      icon: 'flower',
      sortOrder: 1,
      status: 'active',
    });
  });

  it('shows reward reasons and saves a new reason', async () => {
    const apiClient = createFakeApiClient({ listReasons: jest.fn().mockResolvedValue([createReason({ name: '整理房间' })]) });
    const tree = renderSettingsScreen(apiClient);

    await act(async () => undefined);

    const reasonNameInput = findTextInputByPlaceholder(tree.root, '原因名称');
    const reasonAmountInput = findTextInputByPlaceholder(tree.root, '默认数量');
    const saveButton = findButton(tree.root, '保存原因');

    expect(findText(tree.root, '原因枚举管理')).toHaveLength(1);
    expect(findText(tree.root, '整理房间')).toHaveLength(1);

    act(() => {
      reasonNameInput.props.onChangeText('主动阅读');
      reasonAmountInput.props.onChangeText('3');
    });
    await act(async () => {
      await saveButton.props.onPress();
    });

    expect(apiClient.saveReason).toHaveBeenCalledWith({
      familyId: 'family-1',
      assetTypeId: 'asset-1',
      eventType: 'reward',
      name: '主动阅读',
      defaultAmount: 3,
      sortOrder: 1,
      status: 'active',
    });
  });

  it('filters reason list by selected event type', async () => {
    const apiClient = createFakeApiClient();
    const tree = renderSettingsScreen(apiClient);

    await act(async () => undefined);
    await act(async () => {
      await findButton(tree.root, '惩罚原因').props.onPress();
    });

    expect(apiClient.listReasons).toHaveBeenLastCalledWith({ familyId: 'family-1', eventType: 'penalty' });
  });
});

function renderSettingsScreen(
  apiClient = createFakeApiClient(),
  child = createChild(),
  familyName = '我的家庭',
  memberRole: FamilyMemberRole = 'admin',
) {
  return create(
    <ApiClientProvider apiClient={apiClient}>
      <SettingsScreen onSignOut={jest.fn()} familyId="family-1" familyName={familyName} memberRole={memberRole} child={child} />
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

function findTextInputByPlaceholder(root: ReactTestInstance, placeholder: string) {
  return root.findAllByType(TextInput).find((node) => node.props.placeholder === placeholder) as ReactTestInstance & {
    props: { onChangeText: (value: string) => void };
  };
}

function createAsset(overrides: Partial<AssetType> = {}): AssetType {
  return {
    id: 'asset-1',
    familyId: 'family-1',
    code: 'star',
    name: '星星',
    icon: 'star',
    sortOrder: 1,
    status: 'active',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    ...overrides,
  };
}

function createChild(overrides: Partial<Child> = {}): Child {
  return {
    id: 'child-1',
    familyId: 'family-1',
    name: '小朋友',
    avatar: '#ffd166',
    status: 'active',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    ...overrides,
  };
}

function createReason(overrides: Partial<ReasonCode> = {}): ReasonCode {
  return {
    id: 'reason-1',
    familyId: 'family-1',
    assetTypeId: 'asset-1',
    eventType: 'reward',
    name: '整理房间',
    defaultAmount: 1,
    sortOrder: 1,
    status: 'active',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    ...overrides,
  };
}

function createFakeApiClient(overrides: Partial<ApiClient> = {}): ApiClient {
  const fn = jest.fn().mockResolvedValue({});

  return {
    loginWithInviteCode: fn,
    loginWithWechat: fn,
    getCurrentContext: fn,
    createFamily: fn,
    saveChild: jest.fn().mockResolvedValue(createChild()),
    listAssets: jest.fn().mockResolvedValue([createAsset()]),
    saveAsset: jest.fn().mockResolvedValue(createAsset()),
    listReasons: jest.fn().mockResolvedValue([createReason()]),
    saveReason: jest.fn().mockResolvedValue(createReason()),
    createEvent: fn,
    createAdjustment: fn,
    listEvents: fn,
    getBalanceSummary: fn,
    rebuildBalance: fn,
    getTrend: fn,
    ...overrides,
  };
}
