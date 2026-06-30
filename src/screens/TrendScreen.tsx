import { useEffect, useState } from 'react';
import { Button, Text } from 'react-native';

import { EmptyState } from '@/components/EmptyState';
import { LoadingView } from '@/components/LoadingView';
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
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const selectedAsset = assets.find((asset) => asset.id === selectedAssetTypeId);

  useEffect(() => {
    void loadTrend(selectedAssetTypeId, rangeDays);
  }, [selectedAssetTypeId, rangeDays]);

  async function loadTrend(assetTypeId: string, days: number) {
    if (!assetTypeId || !onTrendQuery) {
      return;
    }

    setIsLoading(true);
    setErrorMessage('');

    try {
      const result = await onTrendQuery({
        familyId,
        childId,
        assetTypeId,
        startDate: formatDate(addDays(today, -(days - 1))),
        endDate: formatDate(today),
      });

      setTrend(result);
    } catch {
      setTrend(null);
      setErrorMessage('趋势加载失败');
    } finally {
      setIsLoading(false);
    }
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
      {isLoading ? <LoadingView label="趋势加载中..." /> : null}
      {errorMessage ? <EmptyState title={errorMessage} description="请稍后重试" /> : null}
      {!isLoading && !errorMessage && trend?.points.length === 0 ? <EmptyState title="暂无趋势数据" description="请选择其他日期范围" /> : null}
      {!isLoading && !errorMessage ? trend?.points.map((point) => (
        <Text key={point.date}>{`${point.date} 余额：${point.balance}`}</Text>
      )) : null}
      {!isLoading && !errorMessage && trend ? <Text>{`净变化：${trend.totals.netChange}`}</Text> : null}
      {!isLoading && !errorMessage && trend ? (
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
