import { useEffect, useState } from 'react';
import { Button, Text, TextInput } from 'react-native';

import { useApiClient } from '@/api';
import type { Child, FamilyMemberRole, ReasonCode, ReasonEventType } from '@/types';
import { StaticScreen } from './screenFactory';

interface SettingsScreenProps {
  onSignOut: () => void;
  familyId?: string;
  familyName?: string;
  memberRole?: FamilyMemberRole;
  child?: Child | null;
}

export function SettingsScreen({
  onSignOut,
  familyId = 'family-1',
  familyName = '我的家庭',
  memberRole = 'admin',
  child = null,
}: SettingsScreenProps) {
  const apiClient = useApiClient();
  const [childName, setChildName] = useState(child?.name ?? '');
  const [nameError, setNameError] = useState('');
  const [assetName, setAssetName] = useState('');
  const [assetCode, setAssetCode] = useState('');
  const [reasonEventType, setReasonEventType] = useState<ReasonEventType>('reward');
  const [reasons, setReasons] = useState<ReasonCode[]>([]);
  const [reasonName, setReasonName] = useState('');
  const [reasonAmount, setReasonAmount] = useState('1');

  useEffect(() => {
    void loadReasons(reasonEventType);
  }, [reasonEventType]);

  async function loadReasons(eventType: ReasonEventType) {
    const reasonList = await apiClient.listReasons({ familyId, eventType });

    setReasons(reasonList);
  }

  async function handleSelectReasonEventType(eventType: ReasonEventType) {
    setReasonEventType(eventType);
  }

  async function handleSaveReason() {
    await apiClient.saveReason({
      familyId,
      assetTypeId: 'asset-1',
      eventType: reasonEventType,
      name: reasonName.trim(),
      defaultAmount: Number(reasonAmount),
      sortOrder: 1,
      status: 'active',
    });
  }

  async function handleSaveChild() {
    const name = childName.trim();

    if (!name) {
      setNameError('小朋友姓名不能为空');
      return;
    }

    setNameError('');
    await apiClient.saveChild({
      familyId,
      childId: child?.id,
      name,
      avatar: child?.avatar ?? '#ffd166',
      status: child?.status ?? 'active',
    });
  }

  async function handleSaveAsset() {
    const code = assetCode.trim();
    const name = assetName.trim();

    await apiClient.saveAsset({
      familyId,
      code,
      name,
      icon: code,
      sortOrder: 1,
      status: 'active',
    });
  }

  return (
    <StaticScreen
      title="设置"
      description="这里管理家庭、账户和小朋友档案。"
    >
      <Text>{`家庭：${familyName}`}</Text>
      <Text>{`当前角色：${getRoleLabel(memberRole)}`}</Text>
      <Text>当前小朋友</Text>
      <Text>编辑小朋友姓名</Text>
      <TextInput value={childName} onChangeText={setChildName} placeholder="请输入小朋友姓名" />
      {nameError ? <Text>{nameError}</Text> : null}
      <Button title="保存小朋友" onPress={handleSaveChild} />
      <Text>资产类型管理</Text>
      <TextInput value={assetName} onChangeText={setAssetName} placeholder="资产名称" />
      <TextInput value={assetCode} onChangeText={setAssetCode} placeholder="资产编码" />
      <Button title="保存资产" onPress={handleSaveAsset} />
      <Text>原因枚举管理</Text>
      <Button title="奖励原因" onPress={() => handleSelectReasonEventType('reward')} />
      <Button title="惩罚原因" onPress={() => handleSelectReasonEventType('penalty')} />
      <Button title="消费原因" onPress={() => handleSelectReasonEventType('consume')} />
      {reasons.map((reason) => (
        <Text key={reason.id}>{reason.name}</Text>
      ))}
      <TextInput value={reasonName} onChangeText={setReasonName} placeholder="原因名称" />
      <TextInput value={reasonAmount} onChangeText={setReasonAmount} placeholder="默认数量" />
      <Button title="保存原因" onPress={handleSaveReason} />
      <Button title="退出到登录（开发）" onPress={onSignOut} />
    </StaticScreen>
  );
}

function getRoleLabel(role: FamilyMemberRole): string {
  if (role === 'admin') {
    return '管理员';
  }

  return role;
}
