import { Text } from 'react-native';
import { create, ReactTestInstance } from 'react-test-renderer';

import type { EventLog } from '@/types';
import { LogsScreen } from './LogsScreen';

describe('LogsScreen', () => {
  it('shows asset snapshot from event history even if asset is disabled now', () => {
    const tree = create(<LogsScreen events={[createEvent({ assetName: '已停用小红花' })]} />);

    expect(findText(tree.root, '已停用小红花')).toHaveLength(1);
  });

  it('shows reason snapshot from event history even if reason is disabled now', () => {
    const tree = create(<LogsScreen events={[createEvent({ assetName: '星星', reasonName: '已停用奖励' })]} />);

    expect(findText(tree.root, '已停用奖励')).toHaveLength(1);
  });
});

function findText(root: ReactTestInstance, text: string) {
  return root.findAllByType(Text).filter((node: ReactTestInstance) => node.props.children === text);
}

function createEvent(input: { assetName: string; reasonName?: string }): EventLog {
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
    eventType: 'reward',
    direction: 'increase',
    amount: 1,
    reasonCodeId: 'reason-1',
    reasonSnapshot: {
      id: 'reason-1',
      eventType: 'reward',
      name: input.reasonName ?? '整理房间',
    },
    note: '做得好',
    createdBy: 'user-1',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
  };
}
