import { useState } from 'react';
import { Button, Text, TextInput } from 'react-native';

import { useApiClient } from '@/api';
import { StaticScreen } from './screenFactory';

interface OnboardingScreenProps {
  familyId?: string;
}

export function OnboardingScreen({ familyId = 'family-1' }: OnboardingScreenProps) {
  const apiClient = useApiClient();
  const [name, setName] = useState('');
  const [nameError, setNameError] = useState('');

  async function handleSaveChild() {
    const childName = name.trim();

    if (!childName) {
      setNameError('小朋友姓名不能为空');
      return;
    }

    setNameError('');
    await apiClient.saveChild({
      familyId,
      name: childName,
      avatar: '#ffd166',
      status: 'active',
    });
  }

  return (
    <StaticScreen
      title="创建小朋友档案"
      description="当前还没有小朋友档案，请先填写姓名。"
    >
      <Text>小朋友姓名</Text>
      <TextInput value={name} onChangeText={setName} placeholder="请输入小朋友姓名" />
      {nameError ? <Text>{nameError}</Text> : null}
      <Button title="保存小朋友档案" onPress={handleSaveChild} />
    </StaticScreen>
  );
}
