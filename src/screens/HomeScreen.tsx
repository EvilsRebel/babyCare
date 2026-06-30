import { Button, Text } from 'react-native';

import { EmptyState } from '@/components/EmptyState';
import { LoadingView } from '@/components/LoadingView';
import type { BalanceSummary } from '@/types';
import { StaticScreen } from './screenFactory';

interface HomeScreenProps {
  summary?: BalanceSummary;
  isLoading?: boolean;
  errorMessage?: string;
}

export function HomeScreen({ summary, isLoading = false, errorMessage }: HomeScreenProps) {
  return (
    <StaticScreen
      title="首页"
      description="这里展示当前小朋友余额和今日摘要。"
    >
      {isLoading ? <LoadingView label="首页加载中..." /> : null}
      {errorMessage ? <EmptyState title={errorMessage} description="请稍后重试" /> : null}
      {!isLoading && !errorMessage && summary ? <SummaryContent summary={summary} /> : null}
      <Button title="记奖励" onPress={() => undefined} />
      <Button title="记惩罚" onPress={() => undefined} />
      <Button title="记消费" onPress={() => undefined} />
    </StaticScreen>
  );
}

function SummaryContent({ summary }: { summary: BalanceSummary }) {
  if (!summary.child || summary.assets.length === 0) {
    return <EmptyState title="请先配置小朋友和资产类型" description="完成初始化后再记录奖励和消费" />;
  }

  return (
    <>
      <Text>{`当前小朋友：${summary.child.name}`}</Text>
      {summary.assets.map((asset) => (
        <Text key={asset.id}>{`${asset.name}：${getAssetBalance(summary, asset.id)}`}</Text>
      ))}
      <Text>{`今日奖励：${summary.totals.rewardAmount}`}</Text>
      <Text>{`今日惩罚：${summary.totals.penaltyAmount}`}</Text>
      <Text>{`今日消费：${summary.totals.consumeAmount}`}</Text>
      <Text>{`今日修正：${summary.totals.adjustmentAmount}`}</Text>
    </>
  );
}

function getAssetBalance(summary: BalanceSummary, assetTypeId: string): number {
  return summary.balances.find((balance) => balance.assetTypeId === assetTypeId)?.balance ?? 0;
}
