import { StaticScreen } from './screenFactory';

export function LoginScreen() {
  return (
    <StaticScreen
      title="微信登录"
      description="当前任务只预留登录入口，不实现真实登录逻辑。"
    />
  );
}
