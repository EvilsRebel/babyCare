import { Button, Text } from 'react-native';

import { EmptyState } from '@/components/EmptyState';
import { LoadingView } from '@/components/LoadingView';
import type { EventLog, EventType } from '@/types';
import { StaticScreen } from './screenFactory';

interface LogsScreenProps {
  events?: EventLog[];
  isLoading?: boolean;
  errorMessage?: string;
  onFiltersChange?: (filters: { eventType?: EventType }) => void;
  onCreateAdjustment?: (eventId: string) => void;
}

export function LogsScreen({ events = [], isLoading = false, errorMessage, onFiltersChange, onCreateAdjustment }: LogsScreenProps) {
  return (
    <StaticScreen
      title="日志"
      description="这里展示事件日志列表，事件日志是事实来源。"
    >
      <Button title="只看奖励" onPress={() => onFiltersChange?.({ eventType: 'reward' })} />
      <Button title="只看惩罚" onPress={() => onFiltersChange?.({ eventType: 'penalty' })} />
      <Button title="只看消费" onPress={() => onFiltersChange?.({ eventType: 'consume' })} />
      {isLoading ? <LoadingView label="日志加载中..." /> : null}
      {errorMessage ? <EmptyState title={errorMessage} description="请稍后重试" /> : null}
      {!isLoading && !errorMessage && events.length === 0 ? <EmptyState title="暂无日志" description="调整筛选条件后重试" /> : null}
      {!isLoading && !errorMessage ? events.map((event) => (
        <EventListItem key={event.id} event={event} onCreateAdjustment={onCreateAdjustment} />
      )) : null}
    </StaticScreen>
  );
}

function EventListItem({ event, onCreateAdjustment }: { event: EventLog; onCreateAdjustment?: (eventId: string) => void }) {
  return (
    <>
      <Text>{getEventTypeLabel(event.eventType)}</Text>
      <Text>{event.assetSnapshot.name}</Text>
      <Text>{event.reasonSnapshot.name}</Text>
      <Text>{`数量：${event.amount}`}</Text>
      <Text>{`备注：${event.note}`}</Text>
      <Text>{`时间：${formatEventTime(event.createdAt)}`}</Text>
      {event.relatedEventId ? <Text>{`修正原事件：${event.relatedEventId}`}</Text> : null}
      <Button title="新增修正" onPress={() => onCreateAdjustment?.(event.id)} />
    </>
  );
}

function getEventTypeLabel(eventType: EventType): string {
  if (eventType === 'reward') {
    return '奖励';
  }

  if (eventType === 'penalty') {
    return '惩罚';
  }

  if (eventType === 'consume') {
    return '消费';
  }

  return '修正';
}

function formatEventTime(date: Date): string {
  return date.toISOString().slice(0, 16).replace('T', ' ');
}
