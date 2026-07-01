import type { Family, FamilyMember, InviteCode, User } from '@/types';

import { InviteLoginError, createInviteAuthService, createLoginWithInviteCodeHandler } from './auth';
import type { InviteLoginErrorCode } from './auth';

describe('invite auth service', () => {
  it('creates user with stable login identity and consumes invite code once for first login', async () => {
    const repository = createMemoryInviteAuthRepository({
      families: [createFamily({ id: 'family-1' })],
      inviteCodes: [createInviteCode({ id: 'invite-1', familyId: 'family-1', codeHash: 'hash:FAMILY2026' })],
    });
    const service = createInviteAuthService({ repository, now: createNow(), hashInviteCode: createHash });

    const result = await service.loginWithInviteCode({
      inviteCode: ' family2026 ',
      displayName: '妈妈',
      loginIdentity: 'cloudbase:user-1',
    });

    expect(result.defaultFamilyId).toBe('family-1');
    expect(result.needsOnboarding).toBe(false);
    expect(result.user).toEqual(
      expect.objectContaining({
        id: 'user-1',
        openId: 'cloudbase:user-1',
        nickname: '妈妈',
        avatarUrl: '',
        defaultFamilyId: 'family-1',
      }),
    );
    expect(repository.members).toEqual([
      expect.objectContaining({ familyId: 'family-1', userId: 'user-1', role: 'member', status: 'active' }),
    ]);
    expect(repository.inviteCodes[0]?.usedCount).toBe(1);
    expect(repository.consumeInviteCodeCalls).toEqual([{ inviteCodeId: 'invite-1', maxUses: 3, now: createNow()() }]);
    expect(repository.updateInviteCodeCalls).toHaveLength(0);
  });

  it('updates existing active member without consuming invite code again', async () => {
    const existingUser = createUser({
      id: 'user-existing',
      openId: 'cloudbase:user-1',
      nickname: '旧昵称',
      defaultFamilyId: 'family-1',
    });
    const repository = createMemoryInviteAuthRepository({
      users: [existingUser],
      families: [createFamily({ id: 'family-1' })],
      members: [createMember({ familyId: 'family-1', userId: 'user-existing', role: 'member', status: 'active', createdAt: createNow()() })],
      inviteCodes: [createInviteCode({ id: 'invite-1', familyId: 'family-1', codeHash: 'hash:FAMILY2026', usedCount: 1 })],
    });
    const service = createInviteAuthService({ repository, now: createNow(), hashInviteCode: createHash });

    const result = await service.loginWithInviteCode({
      inviteCode: 'FAMILY2026',
      displayName: '新昵称',
      loginIdentity: 'cloudbase:user-1',
    });

    expect(result.user.id).toBe('user-existing');
    expect(result.user.nickname).toBe('新昵称');
    expect(repository.users).toHaveLength(1);
    expect(repository.members).toHaveLength(1);
    expect(repository.inviteCodes[0]?.usedCount).toBe(1);
    expect(repository.consumeInviteCodeCalls).toHaveLength(0);
  });

  it('rejects first login when atomic invite consume fails', async () => {
    const repository = createMemoryInviteAuthRepository({
      families: [createFamily({ id: 'family-1' })],
      inviteCodes: [createInviteCode({ id: 'invite-1', familyId: 'family-1', codeHash: 'hash:FAMILY2026' })],
      consumeInviteCodeResult: null,
    });
    const service = createInviteAuthService({ repository, now: createNow(), hashInviteCode: createHash });

    await expect(
      service.loginWithInviteCode({
        inviteCode: 'FAMILY2026',
        loginIdentity: 'cloudbase:user-1',
      }),
    ).rejects.toThrow(new InviteLoginError('INVITE_CODE_LIMIT_REACHED'));

    expect(repository.members).toHaveLength(0);
    expect(repository.inviteCodes[0]?.usedCount).toBe(0);
  });

  it.each<[string, InviteLoginErrorCode]>([
    [' ', 'INVITE_CODE_REQUIRED'],
    ['missing', 'INVITE_CODE_INVALID'],
  ])('rejects unusable code %s with %s', async (inviteCode, errorCode) => {
    const repository = createMemoryInviteAuthRepository({ families: [createFamily({ id: 'family-1' })] });
    const service = createInviteAuthService({ repository, now: createNow(), hashInviteCode: createHash });

    await expect(service.loginWithInviteCode({ inviteCode, loginIdentity: 'cloudbase:user-1' })).rejects.toThrow(
      new InviteLoginError(errorCode),
    );
  });

  it.each<[InviteCode, InviteLoginErrorCode]>([
    [createInviteCode({ status: 'disabled' }), 'INVITE_CODE_DISABLED'],
    [createInviteCode({ expiresAt: new Date('2025-12-31T00:00:00.000Z') }), 'INVITE_CODE_EXPIRED'],
    [createInviteCode({ usedCount: 3, maxUses: 3 }), 'INVITE_CODE_LIMIT_REACHED'],
  ])('rejects invite code state with %s', async (inviteCode, errorCode) => {
    const repository = createMemoryInviteAuthRepository({
      families: [createFamily({ id: 'family-1' })],
      inviteCodes: [inviteCode],
    });
    const service = createInviteAuthService({ repository, now: createNow(), hashInviteCode: createHash });

    await expect(service.loginWithInviteCode({ inviteCode: 'FAMILY2026', loginIdentity: 'cloudbase:user-1' })).rejects.toThrow(
      new InviteLoginError(errorCode),
    );
  });

  it('uses invite family and ignores request familyId', async () => {
    const repository = createMemoryInviteAuthRepository({
      families: [createFamily({ id: 'family-1' }), createFamily({ id: 'family-2' })],
      inviteCodes: [createInviteCode({ familyId: 'family-1', codeHash: 'hash:FAMILY2026' })],
    });
    const service = createInviteAuthService({ repository, now: createNow(), hashInviteCode: createHash });

    const result = await service.loginWithInviteCode({
      inviteCode: 'FAMILY2026',
      familyId: 'family-2',
      loginIdentity: 'cloudbase:user-1',
    } as unknown as { inviteCode: string; loginIdentity: string });

    expect(result.defaultFamilyId).toBe('family-1');
    expect(repository.members[0]?.familyId).toBe('family-1');
  });
});

describe('invite auth handler', () => {
  it('injects server login identity and strips request family override', async () => {
    const result = createLoginResult();
    const service = {
      loginWithInviteCode: jest.fn().mockResolvedValue(result),
    };

    await createLoginWithInviteCodeHandler(service)({
      auth: { loginIdentity: 'cloudbase:user-1' },
      input: { inviteCode: 'FAMILY2026', displayName: '妈妈', familyId: 'family-2', loginIdentity: 'body-value' } as unknown as {
        inviteCode: string;
        displayName?: string;
      },
    });

    expect(service.loginWithInviteCode).toHaveBeenCalledWith({
      inviteCode: 'FAMILY2026',
      displayName: '妈妈',
      loginIdentity: 'cloudbase:user-1',
    });
  });
});

function createMemoryInviteAuthRepository(initial: Partial<MemoryInviteAuthRepository> = {}): MemoryInviteAuthRepository {
  return {
    users: initial.users ?? [],
    families: initial.families ?? [],
    members: initial.members ?? [],
    inviteCodes: initial.inviteCodes ?? [],
    consumeInviteCodeCalls: [],
    updateInviteCodeCalls: [],
    consumeInviteCodeResult: initial.consumeInviteCodeResult,
    async findInviteCodeByHash(codeHash) {
      return this.inviteCodes.find((inviteCode) => inviteCode.codeHash === codeHash) ?? null;
    },
    async findFamily(familyId) {
      return this.families.find((family) => family.id === familyId) ?? null;
    },
    async saveUser(input) {
      const existingUser = this.users.find((user) => user.openId === input.openId);

      if (existingUser) {
        Object.assign(existingUser, input);
        return existingUser;
      }

      const user = createUser({ id: `user-${this.users.length + 1}`, ...input });
      this.users.push(user);

      return user;
    },
    async findActiveMember(familyId, userId) {
      return this.members.find((member) => member.familyId === familyId && member.userId === userId && member.status === 'active') ?? null;
    },
    async createMember(input) {
      const member = createMember(input);
      this.members.push(member);

      return member;
    },
    async consumeInviteCode(inviteCodeId, maxUses, now) {
      this.consumeInviteCodeCalls.push({ inviteCodeId, maxUses, now });

      if (this.consumeInviteCodeResult === null) {
        return null;
      }

      const inviteCode = this.inviteCodes.find((item) => item.id === inviteCodeId);

      if (!inviteCode || inviteCode.usedCount >= inviteCode.maxUses) {
        return null;
      }

      inviteCode.usedCount += 1;
      inviteCode.updatedAt = now;
      return inviteCode;
    },
    async updateInviteCode(input) {
      this.updateInviteCodeCalls.push(input);
      const index = this.inviteCodes.findIndex((inviteCode) => inviteCode.id === input.id);
      this.inviteCodes[index] = input;

      return input;
    },
  };
}

interface MemoryInviteAuthRepository {
  users: User[];
  families: Family[];
  members: FamilyMember[];
  inviteCodes: InviteCode[];
  consumeInviteCodeCalls: Array<{ inviteCodeId: string; maxUses: number; now: Date }>;
  updateInviteCodeCalls: InviteCode[];
  consumeInviteCodeResult?: InviteCode | null;
  findInviteCodeByHash(codeHash: string): Promise<InviteCode | null>;
  findFamily(familyId: string): Promise<Family | null>;
  saveUser(input: Omit<User, 'id'>): Promise<User>;
  findActiveMember(familyId: string, userId: string): Promise<FamilyMember | null>;
  createMember(input: Omit<FamilyMember, 'id'>): Promise<FamilyMember>;
  consumeInviteCode(inviteCodeId: string, maxUses: number, now: Date): Promise<InviteCode | null>;
  updateInviteCode(input: InviteCode): Promise<InviteCode>;
}

function createNow() {
  return () => new Date('2026-01-01T00:00:00.000Z');
}

function createHash(inviteCode: string): string {
  return `hash:${inviteCode}`;
}

function createFamily(input: Partial<Family> & Pick<Family, 'id'>): Family {
  return {
    name: '快乐一家',
    createdBy: 'admin-user',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    ...input,
  };
}

function createUser(input: Partial<User> & Pick<User, 'id'>): User {
  return {
    openId: 'cloudbase:user-1',
    nickname: '家长',
    avatarUrl: '',
    defaultFamilyId: 'family-1',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    ...input,
  };
}

function createMember(input: Omit<FamilyMember, 'id'>): FamilyMember {
  return { id: `member-${input.familyId}-${input.userId}`, ...input };
}

function createInviteCode(input: Partial<InviteCode> = {}): InviteCode {
  return {
    id: 'invite-1',
    familyId: 'family-1',
    codeHash: 'hash:FAMILY2026',
    role: 'member',
    status: 'active',
    expiresAt: new Date('2026-02-01T00:00:00.000Z'),
    maxUses: 3,
    usedCount: 0,
    createdBy: 'admin-user',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    ...input,
  };
}

function createLoginResult() {
  const user = createUser({ id: 'user-1' });

  return { user, defaultFamilyId: user.defaultFamilyId, needsOnboarding: false };
}
