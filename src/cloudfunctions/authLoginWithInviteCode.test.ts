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
      getCloudBaseContext: () => ({ uid: 'cloudbase-user-1', openId: 'body-openid' }),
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

  it('returns invite error code instead of throwing raw service error', async () => {
    const db = createMemoryDb();
    const main = createAuthLoginWithInviteCodeMain({
      db,
      now: () => new Date('2026-06-30T00:00:00.000Z'),
      getCloudBaseContext: () => ({ uid: 'cloudbase-user-1' }),
    });

    await expect(main({ inviteCode: 'missing' })).rejects.toEqual(
      expect.objectContaining({ code: 'INVITE_CODE_INVALID' }),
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

interface MemoryDb {
  collections: MemoryCollections;
}

interface MemoryCollections {
  users: Array<Record<string, any>>;
  families: Array<Record<string, any>>;
  family_members: Array<Record<string, any>>;
  invite_codes: Array<Record<string, any>>;
}
