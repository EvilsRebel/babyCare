import { Text } from 'react-native';
import { create, ReactTestInstance } from 'react-test-renderer';

import type { AssetType, ReasonCode } from '@/types';
import { EntryScreen } from './EntryScreen';

describe('EntryScreen', () => {
  it('shows active assets and hides disabled assets for new events', () => {
    const tree = create(
      <EntryScreen
        assets={[
          createAsset({ code: 'star', name: '星星', status: 'active' }),
          createAsset({ code: 'flower', name: '小红花', status: 'disabled' }),
        ]}
      />,
    );

    expect(findText(tree.root, '星星')).toHaveLength(1);
    expect(findText(tree.root, '小红花')).toHaveLength(0);
  });

  it('filters reasons by event type, asset and active status for new events', () => {
    const tree = create(
      <EntryScreen
        selectedEventType="reward"
        selectedAssetTypeId="asset-star"
        reasons={[
          createReason({ id: 'reason-clean', assetTypeId: 'asset-star', eventType: 'reward', status: 'active', name: '整理房间' }),
          createReason({ id: 'reason-late', assetTypeId: 'asset-star', eventType: 'penalty', status: 'active', name: '拖拉' }),
          createReason({ id: 'reason-flower', assetTypeId: 'asset-flower', eventType: 'reward', status: 'active', name: '小红花奖励' }),
          createReason({ id: 'reason-old', assetTypeId: 'asset-star', eventType: 'reward', status: 'disabled', name: '旧奖励' }),
        ]}
      />,
    );

    expect(findText(tree.root, '整理房间')).toHaveLength(1);
    expect(findText(tree.root, '拖拉')).toHaveLength(0);
    expect(findText(tree.root, '小红花奖励')).toHaveLength(0);
    expect(findText(tree.root, '旧奖励')).toHaveLength(0);
  });
});

function findText(root: ReactTestInstance, text: string) {
  return root.findAllByType(Text).filter((node: ReactTestInstance) => node.props.children === text);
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
