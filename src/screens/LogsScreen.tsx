import { Text } from 'react-native';

import type { EventLog } from '@/types';
import { StaticScreen } from './screenFactory';

interface LogsScreenProps {
  events?: EventLog[];
}

export function LogsScreen({ events = [] }: LogsScreenProps) {
  return (
    <StaticScreen
      title="日志"
      description="这里预留事件日志列表，事件日志是事实来源。"
    >
      {events.map((event) => (
        <Text key={`${event.id}-asset`}>{event.assetSnapshot.name}</Text>
      ))}
      {events.map((event) => (
        <Text key={`${event.id}-reason`}>{event.reasonSnapshot.name}</Text>
      ))}
    </StaticScreen>
  );
}
