import { useState } from 'react';
import { Button, Text, TextInput } from 'react-native';

import { useApiClient } from '@/api';
import type { LoginResult } from '@/types';
import { StaticScreen } from './screenFactory';

interface LoginScreenProps {
  onLoginSuccess: (result: LoginResult) => void;
}

export function LoginScreen({ onLoginSuccess }: LoginScreenProps) {
  const apiClient = useApiClient();
  const [inviteCode, setInviteCode] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const hasFailed = Boolean(errorMessage);

  async function handleLogin() {
    const trimmedInviteCode = inviteCode.trim().toUpperCase();
    const trimmedDisplayName = displayName.trim();

    if (!trimmedInviteCode) {
      setErrorMessage('请输入邀请码');
      return;
    }

    setIsLoggingIn(true);
    setErrorMessage('');

    try {
      const result = await apiClient.loginWithInviteCode({
        inviteCode: trimmedInviteCode,
        displayName: trimmedDisplayName || undefined,
      });
      onLoginSuccess(result);
    } catch (error) {
      setErrorMessage(mapInviteLoginError(error));
    } finally {
      setIsLoggingIn(false);
    }
  }

  return (
    <StaticScreen
      title="小朋友奖惩"
      description="输入家庭邀请码后记录奖励、惩罚、消费和余额。"
    >
      <TextInput value={inviteCode} onChangeText={setInviteCode} placeholder="邀请码" autoCapitalize="characters" />
      <TextInput value={displayName} onChangeText={setDisplayName} placeholder="昵称（可选）" />
      {isLoggingIn ? <Text>登录中...</Text> : null}
      {errorMessage ? <Text>{errorMessage}</Text> : null}
      <Button
        title={hasFailed ? '重新进入' : '进入家庭'}
        onPress={handleLogin}
        disabled={isLoggingIn}
      />
    </StaticScreen>
  );
}

function mapInviteLoginError(error: unknown): string {
  if (hasErrorCode(error, 'INVITE_CODE_REQUIRED')) {
    return '请输入邀请码';
  }

  if (hasErrorCode(error, 'INVITE_CODE_INVALID')) {
    return '邀请码不存在';
  }

  if (hasErrorCode(error, 'INVITE_CODE_EXPIRED')) {
    return '邀请码已过期';
  }

  if (hasErrorCode(error, 'INVITE_CODE_DISABLED')) {
    return '邀请码已停用';
  }

  if (hasErrorCode(error, 'INVITE_CODE_LIMIT_REACHED')) {
    return '邀请码使用次数已满';
  }

  return '登录失败，请稍后重试';
}

function hasErrorCode(error: unknown, code: string): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === code;
}
