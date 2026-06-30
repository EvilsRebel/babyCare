import { Text } from 'react-native';

import type { AssetType, ReasonCode, ReasonEventType } from '@/types';
import { StaticScreen } from './screenFactory';

interface EntryScreenProps {
  assets?: AssetType[];
  reasons?: ReasonCode[];
  selectedEventType?: ReasonEventType;
  selectedAssetTypeId?: string;
}

export function EntryScreen({ assets = [], reasons = [], selectedEventType = 'reward', selectedAssetTypeId }: EntryScreenProps) {
  const activeAssets = assets.filter((asset) => asset.status === 'active');
  const activeReasons = reasons.filter((reason) => {
    return (
      reason.status === 'active' &&
      reason.eventType === selectedEventType &&
      (!selectedAssetTypeId || reason.assetTypeId === selectedAssetTypeId)
    );
  });

  return (
    <StaticScreen
      title="记一笔"
      description="这里预留奖励、惩罚、消费等事件录入入口。"
    >
      {activeAssets.map((asset) => (
        <Text key={asset.id}>{asset.name}</Text>
      ))}
      {activeReasons.map((reason) => (
        <Text key={reason.id}>{reason.name}</Text>
      ))}
    </StaticScreen>
  );
}
