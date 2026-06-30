import { Button, Text } from 'react-native';
import { create, ReactTestInstance } from 'react-test-renderer';

import type { AssetType, Balance, BalanceSummary, Child } from '@/types';
import { HomeScreen } from './HomeScreen';

describe('HomeScreen', () => {
  it('shows loading and query error states', () => {
    expect(findText(create(<HomeScreen isLoading />).root, '首页加载中...')).toHaveLength(1);
    expect(findText(create(<HomeScreen errorMessage="首页加载失败" />).root, '首页加载失败')).toHaveLength(1);
  });

  it('shows child balance cards and today summary including negative balance', () => {
    const tree = create(
      <HomeScreen
        summary={createSummary({
          child: createChild({ name: '小朋友' }),
          assets: [createAsset({ id: 'asset-star', name: '星星' }), createAsset({ id: 'asset-flower', name: '小红花' })],
          balances: [
            createBalance({ assetTypeId: 'asset-star', balance: -2 }),
            createBalance({ assetTypeId: 'asset-flower', balance: 5 }),
          ],
          totals: { rewardAmount: 3, penaltyAmount: 2, consumeAmount: 1, adjustmentAmount: 4 },
        })}
      />,
    );

    expect(findText(tree.root, '当前小朋友：小朋友')).toHaveLength(1);
    expect(findText(tree.root, '星星：-2')).toHaveLength(1);
    expect(findText(tree.root, '小红花：5')).toHaveLength(1);
    expect(findText(tree.root, '今日奖励：3')).toHaveLength(1);
    expect(findText(tree.root, '今日惩罚：2')).toHaveLength(1);
    expect(findText(tree.root, '今日消费：1')).toHaveLength(1);
    expect(findText(tree.root, '今日修正：4')).toHaveLength(1);
  });

  it('shows quick entry actions', () => {
    const tree = create(<HomeScreen summary={createSummary()} />);

    expect(findButton(tree.root, '记奖励')).toBeTruthy();
    expect(findButton(tree.root, '记惩罚')).toBeTruthy();
    expect(findButton(tree.root, '记消费')).toBeTruthy();
  });

  it('shows empty state when child or assets are missing', () => {
    const tree = create(<HomeScreen summary={createSummary({ child: null, assets: [], balances: [] })} />);

    expect(findText(tree.root, '请先配置小朋友和资产类型')).toHaveLength(1);
  });
});

function findText(root: ReactTestInstance, text: string) {
  return root.findAllByType(Text).filter((node: ReactTestInstance) => node.props.children === text);
}

function findButton(root: ReactTestInstance, title: string) {
  return root.findAllByType(Button).find((node) => node.props.title === title);
}

function createSummary(overrides: Partial<BalanceSummary> = {}): BalanceSummary {
  return {
    child: createChild(),
    assets: [createAsset({ id: 'asset-star', name: '星星' })],
    balances: [createBalance({ assetTypeId: 'asset-star', balance: 2 })],
    totals: { rewardAmount: 0, penaltyAmount: 0, consumeAmount: 0, adjustmentAmount: 0 },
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

function createAsset(overrides: Partial<AssetType>): AssetType {
  return {
    id: 'asset-star',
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
