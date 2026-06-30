import { useEffect, useState } from 'react';
import { Button, Text } from 'react-native';

import type { AssetType, TrendInput, TrendResult } from '@/types';
import { StaticScreen } from './screenFactory';

interface TrendScreenProps {
  familyId?: string;
  childId?: string;
  assets?: AssetType[];
  today?: Date;
  onTrendQuery?: (input: TrendInput) => Promise<TrendResult>;
}

export function TrendScreen({
  familyId = 'family-1',
  childId = 'child-1',
  assets = [],
  today = new Date(),
  onTrendQuery,
}: TrendScreenProps) {
  const [selectedAssetTypeId, setSelectedAssetTypeId] = useState(assets[0]?.id ?? '');
  const [rangeDays, setRangeDays] = useState(7);
  const [trend, setTrend] = useState<TrendResult | null>(null);
  const selectedAsset = assets.find((asset) => asset.id === selectedAssetTypeId);

  useEffect(() => {
    void loadTrend(selectedAssetTypeId, rangeDays);
  }, [selectedAssetTypeId, rangeDays]);

  async function loadTrend(assetTypeId: string, days: number) {
    if (!assetTypeId || !onTrendQuery) {
      return;
    }

    const result = await onTrendQuery({
      familyId,
      childId,
      assetTypeId,
      startDate: formatDate(addDays(today, -(days - 1))),
      endDate: formatDate(today),
    });

    setTrend(result);
  }

  return (
    <StaticScreen
      title="趋势"
      description="默认展示近 7 天趋势。"
    >
      {assets.map((asset) => (
        <Button key={asset.id} title={asset.name} onPress={() => setSelectedAssetTypeId(asset.id)} />
      ))}
      <Button title="近 3 天" onPress={() => setRangeDays(3)} />
      {selectedAsset ? <Text>{`资产：${selectedAsset.name}`}</Text> : null}
      {trend?.points.length === 0 ? <Text>暂无趋势数据</Text> : null}
      {trend?.points.map((point) => (
        <Text key={point.date}>{`${point.date} 余额：${point.balance}`}</Text>
      ))}
      {trend ? <Text>{`净变化：${trend.totals.netChange}`}</Text> : null}
      {trend ? (
        <Text>{`奖励：${trend.totals.rewardAmount} 惩罚：${trend.totals.penaltyAmount} 消费：${trend.totals.consumeAmount} 修正：${trend.totals.adjustmentAmount}`}</Text>
      ) : null}
    </StaticScreen>
  );
}

function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setUTCDate(result.getUTCDate() + days);

  return result;
}

function formatDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}
