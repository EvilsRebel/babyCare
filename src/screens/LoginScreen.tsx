import { useState } from 'react';
import { Button, Text } from 'react-native';

import { useApiClient } from '@/api';
import type { LoginResult } from '@/types';
import { StaticScreen } from './screenFactory';

interface LoginScreenProps {
  onLoginSuccess: (result: LoginResult) => void;
}

export function LoginScreen({ onLoginSuccess }: LoginScreenProps) {
  const apiClient = useApiClient();
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [loginFailed, setLoginFailed] = useState(false);

  async function handleLogin() {
    setIsLoggingIn(true);
    setLoginFailed(false);

    try {
      const result = await apiClient.loginWithWechat();
      onLoginSuccess(result);
    } catch {
      setLoginFailed(true);
    } finally {
      setIsLoggingIn(false);
    }
  }

  return (
    <StaticScreen
      title="小朋友奖惩"
      description="用微信登录后记录奖励、惩罚、消费和余额。"
    >
      {isLoggingIn ? <Text>登录中...</Text> : null}
      {loginFailed ? <Text>登录失败，请重试</Text> : null}
      <Button
        title={loginFailed ? '重新登录' : '微信登录'}
        onPress={handleLogin}
        disabled={isLoggingIn}
      />
    </StaticScreen>
  );
}
