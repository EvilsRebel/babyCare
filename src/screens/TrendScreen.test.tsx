import { Button, Text } from 'react-native';
import { act, create, ReactTestInstance } from 'react-test-renderer';

import type { AssetType, TrendResult } from '@/types';
import { TrendScreen } from './TrendScreen';

describe('TrendScreen', () => {
  it('shows loading and query error states', async () => {
    const pendingQuery = jest.fn().mockReturnValue(new Promise(() => undefined));
    let loadingTree: ReturnType<typeof create>;

    await act(async () => {
      loadingTree = create(
        <TrendScreen
          familyId="family-1"
          childId="child-1"
          assets={[createAsset({ id: 'asset-star', name: '星星' })]}
          today={new Date('2026-01-07T12:00:00.000Z')}
          onTrendQuery={pendingQuery}
        />,
      );
    });

    expect(findText(loadingTree!.root, '趋势加载中...')).toHaveLength(1);

    const failedQuery = jest.fn().mockRejectedValue(new Error('network'));
    let errorTree: ReturnType<typeof create>;

    await act(async () => {
      errorTree = create(
        <TrendScreen
          familyId="family-1"
          childId="child-1"
          assets={[createAsset({ id: 'asset-star', name: '星星' })]}
          today={new Date('2026-01-07T12:00:00.000Z')}
          onTrendQuery={failedQuery}
        />,
      );
    });

    expect(findText(errorTree!.root, '趋势加载失败')).toHaveLength(1);
  });

  it('loads default seven-day trend and renders points with totals', async () => {
    const onTrendQuery = jest.fn().mockResolvedValue(createTrendResult());
    let tree: ReturnType<typeof create>;

    await act(async () => {
      tree = create(
        <TrendScreen
          familyId="family-1"
          childId="child-1"
          assets={[createAsset({ id: 'asset-star', name: '星星' })]}
          today={new Date('2026-01-07T12:00:00.000Z')}
          onTrendQuery={onTrendQuery}
        />,
      );
    });

    expect(onTrendQuery).toHaveBeenCalledWith({
      familyId: 'family-1',
      childId: 'child-1',
      assetTypeId: 'asset-star',
      startDate: '2026-01-01',
      endDate: '2026-01-07',
    });
    expect(findText(tree!.root, '资产：星星')).toHaveLength(1);
    expect(findText(tree!.root, '2026-01-01 余额：3')).toHaveLength(1);
    expect(findText(tree!.root, '净变化：5')).toHaveLength(1);
    expect(findText(tree!.root, '奖励：5 惩罚：2 消费：1 修正：3')).toHaveLength(1);
  });

  it('queries selected asset and date range', async () => {
    const onTrendQuery = jest.fn().mockResolvedValue(createTrendResult());
    let tree: ReturnType<typeof create>;

    await act(async () => {
      tree = create(
        <TrendScreen
          familyId="family-1"
          childId="child-1"
          assets={[createAsset({ id: 'asset-star', name: '星星' }), createAsset({ id: 'asset-flower', name: '小红花' })]}
          today={new Date('2026-01-07T12:00:00.000Z')}
          onTrendQuery={onTrendQuery}
        />,
      );
    });

    await act(async () => {
      findButton(tree!.root, '小红花').props.onPress();
    });
    await act(async () => {
      findButton(tree!.root, '近 3 天').props.onPress();
    });

    expect(onTrendQuery).toHaveBeenLastCalledWith({
      familyId: 'family-1',
      childId: 'child-1',
      assetTypeId: 'asset-flower',
      startDate: '2026-01-05',
      endDate: '2026-01-07',
    });
  });

  it('renders empty state when trend has no points', async () => {
    const onTrendQuery = jest.fn().mockResolvedValue({ points: [], totals: { rewardAmount: 0, penaltyAmount: 0, consumeAmount: 0, adjustmentAmount: 0, netChange: 0 } });
    let tree: ReturnType<typeof create>;

    await act(async () => {
      tree = create(
        <TrendScreen
          familyId="family-1"
          childId="child-1"
          assets={[createAsset({ id: 'asset-star', name: '星星' })]}
          today={new Date('2026-01-07T12:00:00.000Z')}
          onTrendQuery={onTrendQuery}
        />,
      );
    });

    expect(findText(tree!.root, '暂无趋势数据')).toHaveLength(1);
  });
});

function findText(root: ReactTestInstance, text: string) {
  return root.findAllByType(Text).filter((node: ReactTestInstance) => node.props.children === text);
}

function findButton(root: ReactTestInstance, title: string) {
  return root.findAllByType(Button).find((node) => node.props.title === title) as ReactTestInstance & {
    props: { onPress: () => Promise<void> };
  };
}

function createAsset(input: Partial<AssetType> & Pick<AssetType, 'id' | 'name'>): AssetType {
  return {
    familyId: 'family-1',
    code: input.id,
    icon: 'star',
    sortOrder: 1,
    status: 'active',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    ...input,
  };
}

function createTrendResult(): TrendResult {
  return {
    points: [{ date: '2026-01-01', balance: 3, rewardAmount: 5, penaltyAmount: 2, consumeAmount: 1, adjustmentAmount: 3 }],
    totals: { rewardAmount: 5, penaltyAmount: 2, consumeAmount: 1, adjustmentAmount: 3, netChange: 5 },
  };
}
