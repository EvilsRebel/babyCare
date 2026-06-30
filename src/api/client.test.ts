import type { CreateFamilyInput, LoginResult, LoginWithInviteCodeInput } from '@/types';
import { createApiClient } from './client';
import type { CloudFunctionCaller, CloudFunctionName } from './cloudFunctions';

describe('createApiClient', () => {
  it('maps auth and context methods to cloud functions', async () => {
    const calls: Array<{ name: CloudFunctionName; data: unknown }> = [];
    const apiClient = createApiClient(createFakeCaller(calls));
    const inviteInput: LoginWithInviteCodeInput = { inviteCode: 'FAMILY2026', displayName: '妈妈' };

    await apiClient.loginWithInviteCode(inviteInput);
    await apiClient.loginWithWechat();
    await apiClient.getCurrentContext();

    expect(calls).toEqual([
      { name: 'auth.loginWithInviteCode', data: inviteInput },
      { name: 'auth.loginWithWechat', data: undefined },
      { name: 'family.getCurrentContext', data: undefined },
    ]);
  });

  it('maps family, children, assets, reasons, events, balances and stats methods to cloud functions', async () => {
    const calls: Array<{ name: CloudFunctionName; data: unknown }> = [];
    const apiClient = createApiClient(createFakeCaller(calls));
    const familyInput: CreateFamilyInput = { name: '我的家庭' };

    await apiClient.createFamily(familyInput);
    await apiClient.saveChild({ familyId: 'family-1', name: '小朋友', avatar: '#ffd166', status: 'active' });
    await apiClient.listAssets('family-1');
    await apiClient.saveAsset({
      familyId: 'family-1',
      code: 'star',
      name: '星星',
      icon: 'star',
      sortOrder: 1,
      status: 'active',
    });
    await apiClient.listReasons({ familyId: 'family-1', eventType: 'reward' });
    await apiClient.saveReason({
      familyId: 'family-1',
      assetTypeId: 'asset-1',
      eventType: 'reward',
      name: '整理房间',
      defaultAmount: 2,
      sortOrder: 1,
      status: 'active',
    });
    await apiClient.createEvent({
      familyId: 'family-1',
      childId: 'child-1',
      assetTypeId: 'asset-1',
      eventType: 'reward',
      reasonCodeId: 'reason-1',
      amount: 2,
      note: '做得好',
    });
    await apiClient.createAdjustment({ familyId: 'family-1', relatedEventId: 'event-1', amount: 2, note: '记错了' });
    await apiClient.listEvents({ familyId: 'family-1', page: 1, pageSize: 20 });
    await apiClient.getBalanceSummary({ familyId: 'family-1', childId: 'child-1' });
    await apiClient.rebuildBalance({ familyId: 'family-1', childId: 'child-1', assetTypeId: 'asset-1' });
    await apiClient.getTrend({
      familyId: 'family-1',
      childId: 'child-1',
      assetTypeId: 'asset-1',
      startDate: '2026-01-01',
      endDate: '2026-01-07',
    });

    expect(calls.map((call) => call.name)).toEqual([
      'family.createFamily',
      'children.saveChild',
      'assets.listAssets',
      'assets.saveAsset',
      'reasons.listReasons',
      'reasons.saveReason',
      'events.createEvent',
      'events.createAdjustment',
      'events.listEvents',
      'balances.getSummary',
      'balances.rebuildBalance',
      'stats.getTrend',
    ]);
    expect(calls[0]?.data).toEqual(familyInput);
    expect(calls[2]?.data).toEqual({ familyId: 'family-1' });
  });
});

function createFakeCaller(calls: Array<{ name: CloudFunctionName; data: unknown }>): CloudFunctionCaller {
  return {
    async callFunction<TResponse>(name: CloudFunctionName, data?: unknown): Promise<TResponse> {
      calls.push({ name, data });

      return createResult(name) as TResponse;
    },
  };
}

function createResult(name: CloudFunctionName): unknown {
  if (name === 'auth.loginWithInviteCode' || name === 'auth.loginWithWechat') {
    const loginResult: LoginResult = {
      user: {
        id: 'user-1',
        openId: 'invite:invite-1:1',
        nickname: '家长',
        avatarUrl: '',
        defaultFamilyId: 'family-1',
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        updatedAt: new Date('2026-01-01T00:00:00.000Z'),
      },
      defaultFamilyId: 'family-1',
      needsOnboarding: false,
    };

    return loginResult;
  }

  return {};
}
