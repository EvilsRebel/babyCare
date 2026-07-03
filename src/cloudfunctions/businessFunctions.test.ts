import {
  createAssetsListAssetsMain,
  createAssetsSaveAssetMain,
  createBalancesGetSummaryMain,
  createBalancesRebuildBalanceMain,
  createChildrenSaveChildMain,
  createEventsCreateAdjustmentMain,
  createEventsCreateEventMain,
  createEventsListEventsMain,
  createFamilyCreateFamilyMain,
  createFamilyGetCurrentContextMain,
  createReasonsListReasonsMain,
  createReasonsSaveReasonMain,
  createStatsGetTrendMain,
} from './businessFunctions';

describe('business cloud functions', () => {
  it('uses CloudBase context user id and delegates family functions to repositories', async () => {
    const db = createMemoryDb({
      users: [createUser({ id: 'user-1', openId: 'cloudbase-user-1', defaultFamilyId: 'family-1' })],
      families: [createFamily({ id: 'family-1', name: '我的家庭' })],
      family_members: [createMember({ familyId: 'family-1', userId: 'user-1' })],
      children: [createChild({ id: 'child-1', familyId: 'family-1' })],
      asset_types: [createAsset({ id: 'asset-1', familyId: 'family-1' })],
      balances: [createBalance({ id: 'balance-1', familyId: 'family-1', childId: 'child-1', assetTypeId: 'asset-1' })],
    });

    const context = await createFamilyGetCurrentContextMain(createOptions(db))({ userId: 'request-user' } as never);
    const family = await createFamilyCreateFamilyMain(createOptions(db))({ name: '新家庭', userId: 'request-user' } as never);

    expect(context.user?.openId).toBe('cloudbase-user-1');
    expect(context.family?.id).toBe('family-1');
    expect(family).toEqual(expect.objectContaining({ id: 'family-2', name: '新家庭', createdBy: 'user-1' }));
    expect(db.collections.family_members).toContainEqual(expect.objectContaining({ familyId: 'family-2', userId: 'user-1', role: 'admin' }));
  });

  it('creates and updates children, assets and reasons with context user id', async () => {
    const db = createMemoryDb({
      users: [createUser({ id: 'user-1', openId: 'cloudbase-user-1' })],
      family_members: [createMember({ familyId: 'family-1', userId: 'user-1' })],
    });
    const options = createOptions(db);

    const child = await createChildrenSaveChildMain(options)({
      familyId: 'family-1',
      name: ' 小朋友 ',
      avatar: '#ffd166',
      status: 'active',
      userId: 'request-user',
    } as never);
    const asset = await createAssetsSaveAssetMain(options)({
      familyId: 'family-1',
      code: 'star',
      name: '星星',
      icon: 'star',
      sortOrder: 1,
      status: 'active',
      userId: 'request-user',
    } as never);
    const assets = await createAssetsListAssetsMain(options)({ familyId: 'family-1', userId: 'request-user' } as never);
    const reason = await createReasonsSaveReasonMain(options)({
      familyId: 'family-1',
      assetTypeId: asset.id,
      eventType: 'reward',
      name: '整理房间',
      defaultAmount: 2,
      sortOrder: 1,
      status: 'active',
      userId: 'request-user',
    } as never);
    const reasons = await createReasonsListReasonsMain(options)({ familyId: 'family-1', eventType: 'reward', userId: 'request-user' } as never);

    expect(child).toEqual(expect.objectContaining({ id: 'child-1', name: '小朋友', familyId: 'family-1' }));
    expect(assets).toEqual([asset]);
    expect(reason).toEqual(expect.objectContaining({ id: 'reason-1', defaultAmount: 2 }));
    expect(reasons).toEqual([reason]);
  });

  it('creates events, lists events and rebuilds balances with context user id', async () => {
    const db = createMemoryDb({
      users: [createUser({ id: 'user-1', openId: 'cloudbase-user-1' })],
      family_members: [createMember({ familyId: 'family-1', userId: 'user-1' })],
      children: [createChild({ id: 'child-1', familyId: 'family-1' })],
      asset_types: [createAsset({ id: 'asset-1', familyId: 'family-1' })],
      reason_codes: [createReason({ id: 'reason-1', familyId: 'family-1', assetTypeId: 'asset-1' })],
      balances: [createBalance({ id: 'balance-1', familyId: 'family-1', childId: 'child-1', assetTypeId: 'asset-1', balance: 2 })],
    });
    const options = createOptions(db);

    const created = await createEventsCreateEventMain(options)({
      familyId: 'family-1',
      childId: 'child-1',
      assetTypeId: 'asset-1',
      eventType: 'reward',
      reasonCodeId: 'reason-1',
      amount: 3,
      note: '做得好',
      userId: 'request-user',
    } as never);
    const adjustment = await createEventsCreateAdjustmentMain(options)({
      familyId: 'family-1',
      relatedEventId: created.event.id,
      amount: 1,
      note: '记多了',
      userId: 'request-user',
    } as never);
    const events = await createEventsListEventsMain(options)({ familyId: 'family-1', page: 1, pageSize: 20, userId: 'request-user' } as never);
    const balance = await createBalancesRebuildBalanceMain(options)({
      familyId: 'family-1',
      childId: 'child-1',
      assetTypeId: 'asset-1',
      userId: 'request-user',
    } as never);

    expect(created.event.createdBy).toBe('user-1');
    expect(created.balance.balance).toBe(5);
    expect(adjustment.event).toEqual(expect.objectContaining({ eventType: 'adjustment', direction: 'decrease', createdBy: 'user-1' }));
    expect(events.items.map((event) => event.id)).toEqual([created.event.id, adjustment.event.id]);
    expect(balance.balance).toBe(2);
  });

  it('returns balance summary and stats trend from persisted records', async () => {
    const db = createMemoryDb({
      users: [createUser({ id: 'user-1', openId: 'cloudbase-user-1' })],
      family_members: [createMember({ familyId: 'family-1', userId: 'user-1' })],
      children: [createChild({ id: 'child-1', familyId: 'family-1' })],
      asset_types: [createAsset({ id: 'asset-1', familyId: 'family-1' })],
      balances: [createBalance({ id: 'balance-1', familyId: 'family-1', childId: 'child-1', assetTypeId: 'asset-1', balance: 5 })],
      event_logs: [
        createEvent({ id: 'event-1', familyId: 'family-1', childId: 'child-1', assetTypeId: 'asset-1', eventType: 'reward', direction: 'increase', amount: 5 }),
        createEvent({ id: 'event-2', familyId: 'family-1', childId: 'child-1', assetTypeId: 'asset-1', eventType: 'penalty', direction: 'decrease', amount: 2 }),
      ],
    });
    const options = createOptions(db);

    const summary = await createBalancesGetSummaryMain(options)({ familyId: 'family-1', childId: 'child-1', userId: 'request-user' } as never);
    const trend = await createStatsGetTrendMain(options)({
      familyId: 'family-1',
      childId: 'child-1',
      assetTypeId: 'asset-1',
      startDate: '2026-01-01',
      endDate: '2026-01-07',
      userId: 'request-user',
    } as never);

    expect(summary.totals).toEqual({ rewardAmount: 5, penaltyAmount: 2, consumeAmount: 0, adjustmentAmount: 0 });
    expect(trend.totals).toEqual({ rewardAmount: 5, penaltyAmount: 2, consumeAmount: 0, adjustmentAmount: 0, netChange: 3 });
  });

  it('writes CloudBase business documents without nested data field', async () => {
    const familiesAdd = jest.fn().mockResolvedValue({ id: 'family-2' });
    const familiesDocUpdate = jest.fn().mockResolvedValue({ updated: 1 });
    const membersAdd = jest.fn().mockResolvedValue({ id: 'member-1' });
    const assetsAdd = jest.fn().mockResolvedValue({ id: 'asset-1' });
    const reasonsAdd = jest.fn().mockResolvedValue({ id: 'reason-1' });
    const db = createCloudBaseDb({ familiesAdd, familiesDocUpdate, membersAdd, assetsAdd, reasonsAdd });

    const family = await createFamilyCreateFamilyMain({
      db,
      now: () => new Date('2026-01-01T12:00:00.000Z'),
      getCloudBaseContext: () => ({ TCB_UUID: 'cloudbase-user-1' }),
    })({ name: ' 新家庭 ', userId: 'request-user' } as never);

    expect(family).toEqual(expect.objectContaining({ id: 'family-2', name: ' 新家庭 ', createdBy: 'user-1' }));
    expect(familiesAdd).toHaveBeenCalledWith(expect.objectContaining({ name: ' 新家庭 ', createdBy: 'user-1' }));
    expect(familiesAdd).not.toHaveBeenCalledWith(expect.objectContaining({ data: expect.anything() }));
    expect(familiesDocUpdate).toHaveBeenCalledWith({ id: 'family-2' });
    expect(membersAdd).toHaveBeenCalledWith(expect.objectContaining({ familyId: 'family-2', userId: 'user-1', role: 'admin' }));
    expect(assetsAdd).toHaveBeenCalledWith(expect.objectContaining({ familyId: 'family-2', code: 'star', name: '星星' }));
    expect(reasonsAdd).toHaveBeenCalledWith(expect.objectContaining({ familyId: 'family-2', assetTypeId: 'asset-1' }));
  });
});

function createOptions(db: MemoryDb) {
  return {
    db,
    now: () => new Date('2026-01-01T12:00:00.000Z'),
    getCloudBaseContext: () => ({ environment: { TCB_UUID: 'cloudbase-user-1' } }),
  };
}

function createMemoryDb(initial: Partial<MemoryCollections> = {}): MemoryDb {
  return {
    collections: {
      users: initial.users ?? [],
      families: initial.families ?? [],
      family_members: initial.family_members ?? [],
      invite_codes: initial.invite_codes ?? [],
      children: initial.children ?? [],
      asset_types: initial.asset_types ?? [],
      reason_codes: initial.reason_codes ?? [],
      event_logs: initial.event_logs ?? [],
      balances: initial.balances ?? [],
    },
  };
}

function createCloudBaseDb(overrides: CloudBaseDbOverrides) {
  return {
    collection(name: string) {
      if (name === 'users') {
        return createCollection({ get: jest.fn().mockResolvedValue({ data: [createUser()] }) });
      }

      if (name === 'families') {
        return createCollection({ add: overrides.familiesAdd, docUpdate: overrides.familiesDocUpdate });
      }

      if (name === 'family_members') {
        return createCollection({ add: overrides.membersAdd });
      }

      if (name === 'asset_types') {
        return createCollection({ add: overrides.assetsAdd });
      }

      if (name === 'reason_codes') {
        return createCollection({ add: overrides.reasonsAdd });
      }

      throw new Error(`Unexpected collection ${name}`);
    },
  };
}

function createCollection(handlers: CloudBaseCollectionHandlers) {
  return {
    where: () => ({ get: handlers.get ?? jest.fn().mockResolvedValue({ data: [] }) }),
    doc: () => ({ update: handlers.docUpdate ?? jest.fn().mockResolvedValue({ updated: 1 }) }),
    add: handlers.add ?? jest.fn().mockResolvedValue({ id: 'created-1' }),
  };
}

interface CloudBaseDbOverrides {
  familiesAdd: jest.Mock;
  familiesDocUpdate: jest.Mock;
  membersAdd: jest.Mock;
  assetsAdd: jest.Mock;
  reasonsAdd: jest.Mock;
}

interface CloudBaseCollectionHandlers {
  get?: jest.Mock;
  add?: jest.Mock;
  docUpdate?: jest.Mock;
}

interface MemoryDb {
  collections: MemoryCollections;
}

interface MemoryCollections {
  users: Array<Record<string, any>>;
  families: Array<Record<string, any>>;
  family_members: Array<Record<string, any>>;
  invite_codes: Array<Record<string, any>>;
  children: Array<Record<string, any>>;
  asset_types: Array<Record<string, any>>;
  reason_codes: Array<Record<string, any>>;
  event_logs: Array<Record<string, any>>;
  balances: Array<Record<string, any>>;
}

function createUser(input: Partial<Record<string, any>> = {}) {
  return {
    id: 'user-1',
    _id: 'user-1',
    openId: 'cloudbase-user-1',
    nickname: '家长',
    avatarUrl: '',
    defaultFamilyId: 'family-1',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    ...input,
  };
}

function createFamily(input: Partial<Record<string, any>> = {}) {
  return {
    id: 'family-1',
    _id: 'family-1',
    name: '我的家庭',
    createdBy: 'user-1',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    ...input,
  };
}

function createMember(input: Partial<Record<string, any>> = {}) {
  return {
    id: `member-${input.familyId ?? 'family-1'}-${input.userId ?? 'user-1'}`,
    _id: `member-${input.familyId ?? 'family-1'}-${input.userId ?? 'user-1'}`,
    familyId: 'family-1',
    userId: 'user-1',
    role: 'admin',
    status: 'active',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    ...input,
  };
}

function createChild(input: Partial<Record<string, any>> = {}) {
  return {
    id: 'child-1',
    _id: 'child-1',
    familyId: 'family-1',
    name: '小朋友',
    avatar: '#ffd166',
    status: 'active',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    ...input,
  };
}

function createAsset(input: Partial<Record<string, any>> = {}) {
  return {
    id: 'asset-1',
    _id: 'asset-1',
    familyId: 'family-1',
    code: 'star',
    name: '星星',
    icon: 'star',
    sortOrder: 1,
    status: 'active',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    ...input,
  };
}

function createReason(input: Partial<Record<string, any>> = {}) {
  return {
    id: 'reason-1',
    _id: 'reason-1',
    familyId: 'family-1',
    assetTypeId: 'asset-1',
    eventType: 'reward',
    name: '整理房间',
    defaultAmount: 1,
    sortOrder: 1,
    status: 'active',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    ...input,
  };
}

function createBalance(input: Partial<Record<string, any>> = {}) {
  return {
    id: 'balance-1',
    _id: 'balance-1',
    familyId: 'family-1',
    childId: 'child-1',
    assetTypeId: 'asset-1',
    balance: 0,
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    ...input,
  };
}

function createEvent(input: Partial<Record<string, any>> = {}) {
  return {
    id: 'event-1',
    _id: 'event-1',
    familyId: 'family-1',
    childId: 'child-1',
    assetTypeId: 'asset-1',
    assetSnapshot: { id: 'asset-1', code: 'star', name: '星星', icon: 'star' },
    eventType: 'reward',
    direction: 'increase',
    amount: 1,
    reasonCodeId: 'reason-1',
    reasonSnapshot: { id: 'reason-1', eventType: 'reward', name: '整理房间' },
    note: '备注',
    createdBy: 'user-1',
    createdAt: new Date('2026-01-01T08:00:00.000Z'),
    ...input,
  };
}
