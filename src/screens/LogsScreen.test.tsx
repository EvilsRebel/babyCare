import { Button, Text } from 'react-native';
import { act, create, ReactTestInstance } from 'react-test-renderer';

import type { EventLog, EventType } from '@/types';
import { LogsScreen } from './LogsScreen';

describe('LogsScreen', () => {
  it('shows loading, empty and error states separately', () => {
    expect(findText(create(<LogsScreen isLoading />).root, '日志加载中...')).toHaveLength(1);
    expect(findText(create(<LogsScreen events={[]} />).root, '暂无日志')).toHaveLength(1);
    expect(findText(create(<LogsScreen errorMessage="日志加载失败" />).root, '日志加载失败')).toHaveLength(1);
  });

  it('shows asset snapshot from event history even if asset is disabled now', () => {
    const tree = create(<LogsScreen events={[createEvent({ assetName: '已停用小红花' })]} />);

    expect(findText(tree.root, '已停用小红花')).toHaveLength(1);
  });

  it('shows reason snapshot from event history even if reason is disabled now', () => {
    const tree = create(<LogsScreen events={[createEvent({ assetName: '星星', reasonName: '已停用奖励' })]} />);

    expect(findText(tree.root, '已停用奖励')).toHaveLength(1);
  });

  it('shows event type, amount, note, created time and adjustment marker', () => {
    const tree = create(
      <LogsScreen
        events={[
          createEvent({
            eventType: 'adjustment',
            assetName: '星星',
            reasonName: '整理房间',
            amount: 2,
            note: '修正记录',
            relatedEventId: 'event-original',
            createdAt: new Date('2026-01-02T08:30:00.000Z'),
          }),
        ]}
      />,
    );

    expect(findText(tree.root, '修正')).toHaveLength(1);
    expect(findText(tree.root, '数量：2')).toHaveLength(1);
    expect(findText(tree.root, '备注：修正记录')).toHaveLength(1);
    expect(findText(tree.root, '时间：2026-01-02 08:30')).toHaveLength(1);
    expect(findText(tree.root, '修正原事件：event-original')).toHaveLength(1);
  });

  it('submits filter changes', () => {
    const onFiltersChange = jest.fn();
    const tree = create(<LogsScreen events={[]} onFiltersChange={onFiltersChange} />);

    act(() => {
      findButton(tree.root, '只看奖励').props.onPress();
    });

    expect(onFiltersChange).toHaveBeenCalledWith({ eventType: 'reward' });
  });

  it('starts adjustment from original log item', () => {
    const onCreateAdjustment = jest.fn();
    const tree = create(<LogsScreen events={[createEvent({ assetName: '星星' })]} onCreateAdjustment={onCreateAdjustment} />);

    act(() => {
      findButton(tree.root, '新增修正').props.onPress();
    });

    expect(onCreateAdjustment).toHaveBeenCalledWith('event-1');
  });
});

function findText(root: ReactTestInstance, text: string) {
  return root.findAllByType(Text).filter((node: ReactTestInstance) => node.props.children === text);
}

function findButton(root: ReactTestInstance, title: string) {
  return root.findAllByType(Button).find((node) => node.props.title === title) as ReactTestInstance & {
    props: { onPress: () => void };
  };
}

function createEvent(input: {
  assetName: string;
  reasonName?: string;
  eventType?: EventType;
  amount?: number;
  note?: string;
  relatedEventId?: string;
  createdAt?: Date;
}): EventLog {
  const eventType = input.eventType ?? 'reward';

  return {
    id: 'event-1',
    familyId: 'family-1',
    childId: 'child-1',
    assetTypeId: 'asset-1',
    assetSnapshot: {
      id: 'asset-1',
      code: 'flower',
      name: input.assetName,
      icon: 'flower',
    },
    eventType,
    direction: eventType === 'reward' ? 'increase' : 'decrease',
    amount: input.amount ?? 1,
    reasonCodeId: 'reason-1',
    reasonSnapshot: {
      id: 'reason-1',
      eventType: eventType === 'adjustment' ? 'reward' : eventType,
      name: input.reasonName ?? '整理房间',
    },
    note: input.note ?? '做得好',
    relatedEventId: input.relatedEventId,
    createdBy: 'user-1',
    createdAt: input.createdAt ?? new Date('2026-01-01T00:00:00.000Z'),
  };
}
