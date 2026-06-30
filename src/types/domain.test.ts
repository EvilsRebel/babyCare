import type {
  AppContext,
  Balance,
  BalanceSummary,
  Child,
  CreateAdjustmentInput,
  CreateEventInput,
  CreateEventResult,
  EventLog,
  EventType,
  Family,
  FamilyMember,
  FamilyMemberRole,
  InviteCode,
  LoginResult,
  LoginWithInviteCodeInput,
  PagedResult,
  ReasonCode,
  TrendInput,
  TrendResult,
  User,
} from './index';

describe('shared type exports', () => {
  it('keeps the expected type surface available for compile-time use', () => {
    const eventType: EventType = 'reward';
    const role: FamilyMemberRole = 'member';

    const user: User = {
      id: 'user-1',
      openId: 'invite:invite-1:1',
      nickname: '家长',
      avatarUrl: '',
      defaultFamilyId: 'family-1',
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-02T00:00:00.000Z'),
    };

    const family: Family = {
      id: 'family-1',
      name: '我的家庭',
      createdBy: user.id,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-02T00:00:00.000Z'),
    };

    const member: FamilyMember = {
      id: 'member-1',
      familyId: family.id,
      userId: user.id,
      role,
      status: 'active',
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
    };

    const inviteCode: InviteCode = {
      id: 'invite-1',
      familyId: family.id,
      codeHash: 'hash:FAMILY2026',
      role: 'member',
      status: 'active',
      expiresAt: new Date('2026-02-01T00:00:00.000Z'),
      maxUses: 5,
      usedCount: 1,
      createdBy: user.id,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-02T00:00:00.000Z'),
    };

    const loginWithInviteCodeInput: LoginWithInviteCodeInput = {
      inviteCode: 'FAMILY2026',
      displayName: '妈妈',
    };

    const child: Child = {
      id: 'child-1',
      familyId: family.id,
      name: '小朋友',
      avatar: '#ffd166',
      status: 'active',
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-02T00:00:00.000Z'),
    };

    const reason: ReasonCode = {
      id: 'reason-1',
      familyId: family.id,
      assetTypeId: 'asset-1',
      eventType: 'reward',
      name: '整理房间',
      defaultAmount: 2,
      sortOrder: 1,
      status: 'active',
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-02T00:00:00.000Z'),
    };

    const balance: Balance = {
      id: 'balance-1',
      familyId: family.id,
      childId: child.id,
      assetTypeId: reason.assetTypeId,
      balance: 10,
      updatedAt: new Date('2026-01-02T00:00:00.000Z'),
    };

    const event: EventLog = {
      id: 'event-1',
      familyId: family.id,
      childId: child.id,
      assetTypeId: reason.assetTypeId,
      assetSnapshot: {
        id: reason.assetTypeId,
        code: 'star',
        name: '星星',
        icon: 'star',
      },
      eventType,
      direction: 'increase',
      amount: 2,
      reasonCodeId: reason.id,
      reasonSnapshot: {
        id: reason.id,
        eventType: reason.eventType,
        name: reason.name,
      },
      note: '做得好',
      createdBy: user.id,
      createdAt: new Date('2026-01-02T00:00:00.000Z'),
    };

    const loginResult: LoginResult = {
      user,
      defaultFamilyId: family.id,
      needsOnboarding: false,
    };

    const appContext: AppContext = {
      user,
      family,
      child,
      assets: [],
      balances: [balance],
    };

    const createEventInput: CreateEventInput = {
      familyId: family.id,
      childId: child.id,
      assetTypeId: reason.assetTypeId,
      eventType: 'reward',
      reasonCodeId: reason.id,
      amount: 2,
      note: '做得好',
    };

    const createAdjustmentInput: CreateAdjustmentInput = {
      familyId: family.id,
      relatedEventId: event.id,
      amount: 2,
      note: '修正记录',
    };

    const createEventResult: CreateEventResult = {
      event,
      balance,
    };

    const pagedResult: PagedResult<EventLog> = {
      items: [event],
      total: 1,
      page: 1,
      pageSize: 20,
    };

    const trendInput: TrendInput = {
      familyId: family.id,
      childId: child.id,
      assetTypeId: reason.assetTypeId,
      startDate: '2026-01-01',
      endDate: '2026-01-07',
    };

    const trendResult: TrendResult = {
      points: [
        {
          date: '2026-01-01',
          balance: 10,
          rewardAmount: 2,
          penaltyAmount: 0,
          consumeAmount: 0,
          adjustmentAmount: 0,
        },
      ],
      totals: {
        rewardAmount: 2,
        penaltyAmount: 0,
        consumeAmount: 0,
        adjustmentAmount: 0,
        netChange: 2,
      },
    };

    const balanceSummary: BalanceSummary = {
      child,
      assets: [],
      balances: [balance],
      totals: {
        rewardAmount: 2,
        penaltyAmount: 0,
        consumeAmount: 0,
        adjustmentAmount: 0,
      },
    };

    expect(member.familyId).toBe(family.id);
    expect(inviteCode.familyId).toBe(family.id);
    expect(loginWithInviteCodeInput.inviteCode).toBe('FAMILY2026');
    expect(child.familyId).toBe(family.id);
    expect(loginResult.defaultFamilyId).toBe(family.id);
    expect(appContext.family?.id).toBe(family.id);
    expect(createEventInput.assetTypeId).toBe(reason.assetTypeId);
    expect(createAdjustmentInput.relatedEventId).toBe(event.id);
    expect(createEventResult.balance.balance).toBe(10);
    expect(pagedResult.items).toHaveLength(1);
    expect(trendResult.points[0]?.date).toBe('2026-01-01');
    expect(balanceSummary.totals.rewardAmount).toBe(2);
  });
});
