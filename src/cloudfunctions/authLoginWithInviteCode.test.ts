import { createAuthLoginWithInviteCodeMain } from './authLoginWithInviteCode';

describe('authLoginWithInviteCode cloud function', () => {
  it('logs in with invite code using CloudBase context identity', async () => {
    const db = createMemoryDb({
      invite_codes: [
        {
          _id: 'invite-1',
          id: 'invite-1',
          familyId: 'family-1',
          codeHash: 'a993ce30af36ecdd98c02c95d33fa6dbc73a2e8e9622a15d817761e6d2444eed',
          role: 'member',
          status: 'active',
          expiresAt: new Date('2026-12-31T23:59:59.000Z'),
          maxUses: 10,
          usedCount: 0,
          createdBy: 'system',
          createdAt: new Date('2026-01-01T00:00:00.000Z'),
          updatedAt: new Date('2026-01-01T00:00:00.000Z'),
        },
      ],
      families: [
        {
          _id: 'family-1',
          id: 'family-1',
          name: '我的家庭',
          createdBy: 'system',
          createdAt: new Date('2026-01-01T00:00:00.000Z'),
          updatedAt: new Date('2026-01-01T00:00:00.000Z'),
        },
      ],
    });
    const main = createAuthLoginWithInviteCodeMain({
      db,
      now: () => new Date('2026-06-30T00:00:00.000Z'),
      getCloudBaseContext: () => ({ TCB_UUID: 'cloudbase-user-1', uid: 'body-user-id' }),
    });

    const result = await main({
      inviteCode: ' family2026 ',
      displayName: '妈妈',
      loginIdentity: 'body-value',
      familyId: 'family-2',
    } as unknown as { inviteCode: string; displayName: string });

    expect(result.defaultFamilyId).toBe('family-1');
    expect(result.user).toEqual(
      expect.objectContaining({
        id: 'user-1',
        openId: 'cloudbase-user-1',
        nickname: '妈妈',
        defaultFamilyId: 'family-1',
      }),
    );
    expect(db.collections.users).toHaveLength(1);
    expect(db.collections.family_members).toEqual([
      expect.objectContaining({ familyId: 'family-1', userId: 'user-1', role: 'member', status: 'active' }),
    ]);
    expect(db.collections.invite_codes[0].usedCount).toBe(1);
  });

  it('reads CloudBase parsed identity from environment context', async () => {
    const db = createMemoryDb({
      invite_codes: [
        {
          _id: 'invite-1',
          id: 'invite-1',
          familyId: 'family-1',
          codeHash: 'a993ce30af36ecdd98c02c95d33fa6dbc73a2e8e9622a15d817761e6d2444eed',
          role: 'member',
          status: 'active',
          expiresAt: new Date('2026-12-31T23:59:59.000Z'),
          maxUses: 10,
          usedCount: 0,
          createdBy: 'system',
          createdAt: new Date('2026-01-01T00:00:00.000Z'),
          updatedAt: new Date('2026-01-01T00:00:00.000Z'),
        },
      ],
      families: [
        {
          _id: 'family-1',
          id: 'family-1',
          name: '我的家庭',
          createdBy: 'system',
          createdAt: new Date('2026-01-01T00:00:00.000Z'),
          updatedAt: new Date('2026-01-01T00:00:00.000Z'),
        },
      ],
    });
    const main = createAuthLoginWithInviteCodeMain({
      db,
      now: () => new Date('2026-06-30T00:00:00.000Z'),
      getCloudBaseContext: () => ({ environment: { TCB_UUID: 'cloudbase-user-2' } }),
    });

    const result = await main({ inviteCode: 'family2026' });

    expect(result.user.openId).toBe('cloudbase-user-2');
  });

  it('returns invite error code instead of throwing raw service error', async () => {
    const db = createMemoryDb();
    const main = createAuthLoginWithInviteCodeMain({
      db,
      now: () => new Date('2026-06-30T00:00:00.000Z'),
      getCloudBaseContext: () => ({ environment: { TCB_UUID: 'cloudbase-user-1' } }),
    });

    await expect(main({ inviteCode: 'missing' })).rejects.toEqual(
      expect.objectContaining({ code: 'INVITE_CODE_INVALID' }),
    );
  });

  it('writes CloudBase documents without nested data field', async () => {
    const usersAdd = jest.fn().mockResolvedValue({ id: 'user-1' });
    const usersDocUpdate = jest.fn().mockResolvedValue({ updated: 1 });
    const membersAdd = jest.fn().mockResolvedValue({ id: 'member-1' });
    const membersDocUpdate = jest.fn().mockResolvedValue({ updated: 1 });
    const inviteCodeUpdate = jest.fn().mockResolvedValue({ updated: 1 });
    const db = createCloudBaseDb({ usersAdd, usersDocUpdate, membersAdd, membersDocUpdate, inviteCodeUpdate });
    const main = createAuthLoginWithInviteCodeMain({
      db,
      now: () => new Date('2026-06-30T00:00:00.000Z'),
      getCloudBaseContext: () => ({ TCB_UUID: 'cloudbase-user-1' }),
    });

    await main({ inviteCode: 'family2026' });

    expect(usersAdd).toHaveBeenCalledWith(
      expect.objectContaining({ openId: 'cloudbase-user-1', nickname: '家庭成员', defaultFamilyId: 'family-1' }),
    );
    expect(usersAdd).not.toHaveBeenCalledWith(expect.objectContaining({ data: expect.anything() }));
    expect(usersDocUpdate).toHaveBeenCalledWith(expect.objectContaining({ id: 'user-1' }));
    expect(membersAdd).toHaveBeenCalledWith(expect.objectContaining({ familyId: 'family-1', userId: 'user-1', role: 'member' }));
    expect(membersDocUpdate).toHaveBeenCalledWith(expect.objectContaining({ id: 'member-1' }));
    expect(inviteCodeUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ usedCount: expect.anything(), updatedAt: new Date('2026-06-30T00:00:00.000Z') }),
    );
  });
});

function createMemoryDb(initial: Partial<MemoryCollections> = {}): MemoryDb {
  const collections: MemoryCollections = {
    users: initial.users ?? [],
    families: initial.families ?? [],
    family_members: initial.family_members ?? [],
    invite_codes: initial.invite_codes ?? [],
  };

  return { collections };
}

function createCloudBaseDb(overrides: CloudBaseDbOverrides) {
  return {
    command: {
      inc: (value: number) => ({ $inc: value }),
      lt: (value: number) => ({ $lt: value }),
    },
    collection(name: string) {
      if (name === 'invite_codes') {
        return createCollection({
          get: jest
            .fn()
            .mockResolvedValueOnce({
              data: [
                {
                  _id: 'invite-1-doc',
                  id: 'invite-1',
                  familyId: 'family-1',
                  codeHash: 'a993ce30af36ecdd98c02c95d33fa6dbc73a2e8e9622a15d817761e6d2444eed',
                  role: 'member',
                  status: 'active',
                  expiresAt: new Date('2026-12-31T23:59:59.000Z'),
                  maxUses: 10,
                  usedCount: 0,
                  createdBy: 'system',
                  createdAt: new Date('2026-01-01T00:00:00.000Z'),
                  updatedAt: new Date('2026-01-01T00:00:00.000Z'),
                },
              ],
            })
            .mockResolvedValueOnce({
              data: [
                {
                  _id: 'invite-1-doc',
                  id: 'invite-1',
                  familyId: 'family-1',
                  codeHash: 'a993ce30af36ecdd98c02c95d33fa6dbc73a2e8e9622a15d817761e6d2444eed',
                  role: 'member',
                  status: 'active',
                  expiresAt: new Date('2026-12-31T23:59:59.000Z'),
                  maxUses: 10,
                  usedCount: 1,
                  createdBy: 'system',
                  createdAt: new Date('2026-01-01T00:00:00.000Z'),
                  updatedAt: new Date('2026-06-30T00:00:00.000Z'),
                },
              ],
            }),
          update: overrides.inviteCodeUpdate,
        });
      }

      if (name === 'families') {
        return createCollection({ get: jest.fn().mockResolvedValue({ data: [createFamilyRecord()] }) });
      }

      if (name === 'users') {
        return createCollection({ get: jest.fn().mockResolvedValue({ data: [] }), add: overrides.usersAdd, docUpdate: overrides.usersDocUpdate });
      }

      if (name === 'family_members') {
        return createCollection({ get: jest.fn().mockResolvedValue({ data: [] }), add: overrides.membersAdd, docUpdate: overrides.membersDocUpdate });
      }

      throw new Error(`Unexpected collection ${name}`);
    },
  };
}

function createCollection(handlers: CloudBaseCollectionHandlers) {
  return {
    where: () => ({ get: handlers.get ?? jest.fn().mockResolvedValue({ data: [] }), update: handlers.update ?? jest.fn().mockResolvedValue({ updated: 1 }) }),
    doc: () => ({ update: handlers.docUpdate ?? jest.fn().mockResolvedValue({ updated: 1 }) }),
    add: handlers.add ?? jest.fn().mockResolvedValue({ id: 'created-1' }),
  };
}

function createFamilyRecord() {
  return {
    _id: 'family-1',
    id: 'family-1',
    name: '我的家庭',
    createdBy: 'system',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  };
}

interface CloudBaseDbOverrides {
  usersAdd: jest.Mock;
  usersDocUpdate: jest.Mock;
  membersAdd: jest.Mock;
  membersDocUpdate: jest.Mock;
  inviteCodeUpdate: jest.Mock;
}

interface CloudBaseCollectionHandlers {
  get?: jest.Mock;
  update?: jest.Mock;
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
}
