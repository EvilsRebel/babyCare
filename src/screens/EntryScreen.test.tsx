import { Button, Text, TextInput } from 'react-native';
import { act, create, ReactTestInstance } from 'react-test-renderer';

import { ApiClientProvider } from '@/api';
import type { ApiClient, AssetType, Balance, CreateEventResult, EventLog, ReasonCode } from '@/types';
import { EntryScreen } from './EntryScreen';

describe('EntryScreen', () => {
  it('shows active assets and hides disabled assets for new events', () => {
    const tree = renderEntryScreen({
      assets: [
        createAsset({ id: 'asset-star', code: 'star', name: '星星', status: 'active' }),
        createAsset({ id: 'asset-flower', code: 'flower', name: '小红花', status: 'disabled' }),
      ],
    });

    expect(findText(tree.root, '星星')).toHaveLength(1);
    expect(findText(tree.root, '小红花')).toHaveLength(0);
  });

  it('filters reasons by event type, asset and active status for new events', () => {
    const tree = renderEntryScreen({
      selectedEventType: 'reward',
      selectedAssetTypeId: 'asset-star',
      reasons: [
        createReason({ id: 'reason-clean', assetTypeId: 'asset-star', eventType: 'reward', status: 'active', name: '整理房间' }),
        createReason({ id: 'reason-late', assetTypeId: 'asset-star', eventType: 'penalty', status: 'active', name: '拖拉' }),
        createReason({ id: 'reason-flower', assetTypeId: 'asset-flower', eventType: 'reward', status: 'active', name: '小红花奖励' }),
        createReason({ id: 'reason-old', assetTypeId: 'asset-star', eventType: 'reward', status: 'disabled', name: '旧奖励' }),
      ],
    });

    expect(findText(tree.root, '整理房间')).toHaveLength(1);
    expect(findText(tree.root, '拖拉')).toHaveLength(0);
    expect(findText(tree.root, '小红花奖励')).toHaveLength(0);
    expect(findText(tree.root, '旧奖励')).toHaveLength(0);
  });

  it('switches event type, fills reason default amount and submits createEvent', async () => {
    const apiClient = createFakeApiClient();
    const onEventCreated = jest.fn();
    const tree = renderEntryScreen(
      {
        assets: [createAsset({ id: 'asset-star', code: 'star', name: '星星' })],
        reasons: [createReason({ id: 'reason-late', assetTypeId: 'asset-star', eventType: 'penalty', name: '拖拉', defaultAmount: 2 })],
        onEventCreated,
      },
      apiClient,
    );

    act(() => {
      findButton(tree.root, '惩罚').props.onPress();
    });
    act(() => {
      findButton(tree.root, '星星').props.onPress();
    });
    act(() => {
      findButton(tree.root, '拖拉').props.onPress();
      findTextInputByPlaceholder(tree.root, '备注').props.onChangeText('晚上拖拉');
    });
    await act(async () => {
      await findButton(tree.root, '提交').props.onPress();
    });

    expect(findTextInputByPlaceholder(tree.root, '数量').props.value).toBe('2');
    expect(apiClient.createEvent).toHaveBeenCalledWith({
      familyId: 'family-1',
      childId: 'child-1',
      assetTypeId: 'asset-star',
      eventType: 'penalty',
      reasonCodeId: 'reason-late',
      amount: 2,
      note: '晚上拖拉',
    });
    expect(onEventCreated).toHaveBeenCalledTimes(1);
  });

  it('shows current balance in consume mode', () => {
    const tree = renderEntryScreen({
      assets: [createAsset({ id: 'asset-star', code: 'star', name: '星星' })],
      balances: [createBalance({ assetTypeId: 'asset-star', balance: 5 })],
    });

    act(() => {
      findButton(tree.root, '消费').props.onPress();
      findButton(tree.root, '星星').props.onPress();
    });

    expect(findText(tree.root, '当前余额：5')).toHaveLength(1);
  });

  it('shows insufficient balance error near consume input', async () => {
    const apiClient = createFakeApiClient({ createEvent: jest.fn().mockRejectedValue({ code: 'INSUFFICIENT_BALANCE' }) });
    const tree = renderEntryScreen(
      {
        assets: [createAsset({ id: 'asset-star', code: 'star', name: '星星' })],
        balances: [createBalance({ assetTypeId: 'asset-star', balance: 1 })],
        reasons: [createReason({ id: 'reason-consume', assetTypeId: 'asset-star', eventType: 'consume', name: '兑换', defaultAmount: 2 })],
      },
      apiClient,
    );

    act(() => {
      findButton(tree.root, '消费').props.onPress();
    });
    act(() => {
      findButton(tree.root, '星星').props.onPress();
    });
    act(() => {
      findButton(tree.root, '兑换').props.onPress();
    });
    await act(async () => {
      await findButton(tree.root, '提交').props.onPress();
    });

    expect(findText(tree.root, '余额不足，无法消费')).toHaveLength(1);
  });

  it('shows inline validation for required fields and positive amount', async () => {
    const apiClient = createFakeApiClient();
    const tree = renderEntryScreen({}, apiClient);

    await act(async () => {
      await findButton(tree.root, '提交').props.onPress();
    });

    expect(findText(tree.root, '请选择资产')).toHaveLength(1);
    expect(findText(tree.root, '请选择原因')).toHaveLength(1);
    expect(findText(tree.root, '数量必须大于 0')).toHaveLength(1);
    expect(apiClient.createEvent).not.toHaveBeenCalled();
  });
});

function renderEntryScreen(props: Partial<React.ComponentProps<typeof EntryScreen>>, apiClient = createFakeApiClient()) {
  return create(
    <ApiClientProvider apiClient={apiClient}>
      <EntryScreen familyId="family-1" childId="child-1" {...props} />
    </ApiClientProvider>,
  );
}

function findText(root: ReactTestInstance, text: string) {
  return root.findAllByType(Text).filter((node: ReactTestInstance) => node.props.children === text);
}

function findButton(root: ReactTestInstance, title: string) {
  return root.findAllByType(Button).find((node) => node.props.title === title) as ReactTestInstance & {
    props: { onPress: () => Promise<void> | void };
  };
}

function findTextInputByPlaceholder(root: ReactTestInstance, placeholder: string) {
  return root.findAllByType(TextInput).find((node) => node.props.placeholder === placeholder) as ReactTestInstance & {
    props: { value: string; onChangeText: (value: string) => void };
  };
}

function createAsset(overrides: Partial<AssetType>): AssetType {
  return {
    id: `asset-${overrides.code}`,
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

function createReason(overrides: Partial<ReasonCode>): ReasonCode {
  return {
    id: 'reason-1',
    familyId: 'family-1',
    assetTypeId: 'asset-star',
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

function createBalance(overrides: Partial<Balance>): Balance {
  return {
    id: 'balance-1',
    familyId: 'family-1',
    childId: 'child-1',
    assetTypeId: 'asset-star',
    balance: 0,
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
    saveChild: fn,
    listAssets: fn,
    saveAsset: fn,
    listReasons: fn,
    saveReason: fn,
    createEvent: jest.fn().mockResolvedValue(createEventResult()),
    createAdjustment: fn,
    listEvents: fn,
    getBalanceSummary: fn,
    rebuildBalance: fn,
    getTrend: fn,
    ...overrides,
  };
}

function createEventResult(): CreateEventResult {
  return {
    event: createEvent(),
    balance: createBalance({ balance: 2 }),
  };
}

function createEvent(overrides: Partial<EventLog> = {}): EventLog {
  return {
    id: 'event-1',
    familyId: 'family-1',
    childId: 'child-1',
    assetTypeId: 'asset-star',
    assetSnapshot: { id: 'asset-star', code: 'star', name: '星星', icon: 'star' },
    eventType: 'reward',
    direction: 'increase',
    amount: 1,
    reasonCodeId: 'reason-1',
    reasonSnapshot: { id: 'reason-1', eventType: 'reward', name: '整理房间' },
    note: '做得好',
    createdBy: 'user-1',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    ...overrides,
  };
}
