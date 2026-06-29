import { Button } from 'react-native';

import { StaticScreen } from './screenFactory';

interface SettingsScreenProps {
  onSignOut: () => void;
}

export function SettingsScreen({ onSignOut }: SettingsScreenProps) {
  return (
    <StaticScreen
      title="设置"
      description="这里预留家庭和账户设置入口，当前不实现业务逻辑。"
    >
      <Button title="退出到登录（开发）" onPress={onSignOut} />
    </StaticScreen>
  );
}
