import { Text } from 'react-native';
import { create, ReactTestInstance } from 'react-test-renderer';

import { EmptyState } from './EmptyState';

describe('EmptyState', () => {
  it('renders reusable empty state title and description', () => {
    const tree = create(<EmptyState title="暂无日志" description="调整筛选条件后重试" />);

    expect(findText(tree.root, '暂无日志')).toHaveLength(1);
    expect(findText(tree.root, '调整筛选条件后重试')).toHaveLength(1);
  });
});

function findText(root: ReactTestInstance, text: string) {
  return root.findAllByType(Text).filter((node: ReactTestInstance) => node.props.children === text);
}
