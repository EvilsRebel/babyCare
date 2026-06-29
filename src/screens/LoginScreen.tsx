import { Button } from 'react-native';

import { StaticScreen } from './screenFactory';

interface LoginScreenProps {
  onEnterApp: () => void;
}

export function LoginScreen({ onEnterApp }: LoginScreenProps) {
  return (
    <StaticScreen
      title="微信登录"
      description="当前任务只预留登录入口，不实现真实登录逻辑。"
    >
      <Button title="进入应用（开发）" onPress={onEnterApp} />
    </StaticScreen>
  );
}
