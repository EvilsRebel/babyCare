import { useState } from 'react';
import { Button, Text, TextInput } from 'react-native';

import { useApiClient } from '@/api';
import type { AssetType, Balance, ReasonCode, ReasonEventType } from '@/types';
import { StaticScreen } from './screenFactory';

interface EntryScreenProps {
  familyId?: string;
  childId?: string;
  assets?: AssetType[];
  reasons?: ReasonCode[];
  balances?: Balance[];
  selectedEventType?: ReasonEventType;
  selectedAssetTypeId?: string;
  onEventCreated?: () => void;
}

export function EntryScreen({
  familyId = 'family-1',
  childId = 'child-1',
  assets = [],
  reasons = [],
  balances = [],
  selectedEventType = 'reward',
  selectedAssetTypeId,
  onEventCreated,
}: EntryScreenProps) {
  const apiClient = useApiClient();
  const [eventType, setEventType] = useState<ReasonEventType>(selectedEventType);
  const [assetTypeId, setAssetTypeId] = useState(selectedAssetTypeId ?? '');
  const [reasonCodeId, setReasonCodeId] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  const activeAssets = assets.filter((asset) => asset.status === 'active');
  const activeReasons = reasons.filter((reason) => {
    return reason.status === 'active' && reason.eventType === eventType && (!assetTypeId || reason.assetTypeId === assetTypeId);
  });
  const currentBalance = balances.find((balance) => balance.assetTypeId === assetTypeId)?.balance;

  function handleSelectEventType(nextEventType: ReasonEventType) {
    setEventType(nextEventType);
    setReasonCodeId('');
    setAmount('');
  }

  function handleSelectAsset(asset: AssetType) {
    setAssetTypeId(asset.id);
    setReasonCodeId('');
    setAmount('');
  }

  function handleSelectReason(reason: ReasonCode) {
    setReasonCodeId(reason.id);
    setAmount(String(reason.defaultAmount));
  }

  async function handleSubmit() {
    const validationErrors = validateEntryForm({ assetTypeId, reasonCodeId, amount });

    if (validationErrors.length > 0) {
      setErrors(validationErrors);
      return;
    }

    setErrors([]);

    try {
      await apiClient.createEvent({
        familyId,
        childId,
        assetTypeId,
        eventType,
        reasonCodeId,
        amount: Number(amount),
        note: note.trim(),
      });
      onEventCreated?.();
    } catch (error) {
      setErrors(mapEntryError(error));
    }
  }

  return (
    <StaticScreen
      title="记一笔"
      description="这里预留奖励、惩罚、消费等事件录入入口。"
    >
      <Button title="奖励" onPress={() => handleSelectEventType('reward')} />
      <Button title="惩罚" onPress={() => handleSelectEventType('penalty')} />
      <Button title="消费" onPress={() => handleSelectEventType('consume')} />
      {activeAssets.map((asset) => (
        <Button key={asset.id} title={asset.name} onPress={() => handleSelectAsset(asset)} />
      ))}
      {eventType === 'consume' && currentBalance !== undefined ? <Text>{`当前余额：${currentBalance}`}</Text> : null}
      {activeReasons.map((reason) => (
        <Button key={reason.id} title={reason.name} onPress={() => handleSelectReason(reason)} />
      ))}
      <TextInput value={amount} onChangeText={setAmount} placeholder="数量" />
      <TextInput value={note} onChangeText={setNote} placeholder="备注" />
      {errors.map((error) => (
        <Text key={error}>{error}</Text>
      ))}
      <Button title="提交" onPress={handleSubmit} />
    </StaticScreen>
  );
}

interface EntryFormValidationInput {
  assetTypeId: string;
  reasonCodeId: string;
  amount: string;
}

function mapEntryError(error: unknown): string[] {
  if (hasErrorCode(error, 'INSUFFICIENT_BALANCE')) {
    return ['余额不足，无法消费'];
  }

  return ['提交失败，请稍后重试'];
}

function hasErrorCode(error: unknown, code: string): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === code;
}

function validateEntryForm(input: EntryFormValidationInput): string[] {
  const errors: string[] = [];

  if (!input.assetTypeId) {
    errors.push('请选择资产');
  }

  if (!input.reasonCodeId) {
    errors.push('请选择原因');
  }

  if (Number(input.amount) <= 0) {
    errors.push('数量必须大于 0');
  }

  return errors;
}
