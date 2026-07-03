import crypto from 'crypto';

import { InviteLoginError, createInviteAuthService, createLoginWithInviteCodeHandler } from '@/server/auth';
import type { Family, FamilyMember, InviteCode, User } from '@/types';

interface CloudBaseContext {
  TCB_UUID?: string;
  TCB_CUSTOM_USER_ID?: string;
  WX_OPENID?: string;
  uid?: string;
  openId?: string;
  OPENID?: string;
  FROM_OPENID?: string;
  environment?: CloudBaseContext;
  environ?: CloudBaseContext;
}

interface CreateAuthLoginWithInviteCodeMainOptions {
  db: CloudFunctionDb;
  now: () => Date;
  getCloudBaseContext: () => CloudBaseContext;
}

interface CloudFunctionDb {
  collections?: MemoryCollections;
  collection?<T = Record<string, unknown>>(name: string): CloudBaseCollection<T>;
  command?: {
    inc(value: number): unknown;
    lt(value: number): unknown;
  };
}

interface MemoryCollections {
  users: Array<Record<string, any>>;
  families: Array<Record<string, any>>;
  family_members: Array<Record<string, any>>;
  invite_codes: Array<Record<string, any>>;
}

interface CloudBaseCollection<T> {
  where(query: Record<string, unknown>): CloudBaseQuery<T>;
  doc(id: string): CloudBaseDocument<T>;
  add(input: Record<string, unknown>): Promise<{ id?: string; _id?: string }>;
}

interface CloudBaseQuery<T> {
  get(): Promise<{ data: T[] }>;
  update(input: Record<string, unknown>): Promise<{ updated?: number }>;
}

interface CloudBaseDocument<T> {
  update(input: Record<string, unknown>): Promise<{ updated?: number }>;
}

type CloudFunctionEvent = {
  inviteCode?: string;
  displayName?: string;
};

export function createAuthLoginWithInviteCodeMain(options: CreateAuthLoginWithInviteCodeMainOptions) {
  const repository = options.db.collections
    ? new MemoryInviteAuthRepository(options.db.collections)
    : new CloudBaseInviteAuthRepository(options.db);
  const service = createInviteAuthService({ repository, now: options.now, hashInviteCode });
  const handler = createLoginWithInviteCodeHandler(service);

  return async (event: CloudFunctionEvent) => {
    try {
      return await handler({
        auth: { loginIdentity: getLoginIdentity(options.getCloudBaseContext()) },
        input: {
          inviteCode: event.inviteCode ?? '',
          displayName: event.displayName,
        },
      });
    } catch (error) {
      if (error instanceof InviteLoginError) {
        throw { code: error.code, message: error.message };
      }

      throw error;
    }
  };
}

function getLoginIdentity(context: CloudBaseContext): string {
  const parsedContext = context.environment ?? context.environ ?? context;
  const loginIdentity = parsedContext.TCB_UUID ?? parsedContext.TCB_CUSTOM_USER_ID ?? parsedContext.WX_OPENID ?? parsedContext.uid ?? parsedContext.openId ?? parsedContext.OPENID ?? parsedContext.FROM_OPENID;

  if (!loginIdentity) {
    throw { code: 'UNAUTHENTICATED', message: 'UNAUTHENTICATED' };
  }

  return loginIdentity;
}

function hashInviteCode(inviteCode: string): string {
  return crypto.createHash('sha256').update(inviteCode).digest('hex');
}

class MemoryInviteAuthRepository {
  constructor(private readonly collections: MemoryCollections) {}

  async findInviteCodeByHash(codeHash: string): Promise<InviteCode | null> {
    return toInviteCode(this.collections.invite_codes.find((inviteCode) => inviteCode.codeHash === codeHash) ?? null);
  }

  async findFamily(familyId: string): Promise<Family | null> {
    return toFamily(this.collections.families.find((family) => family.id === familyId || family._id === familyId) ?? null);
  }

  async saveUser(input: Omit<User, 'id'>): Promise<User> {
    const existingUser = this.collections.users.find((user) => user.openId === input.openId);

    if (existingUser) {
      Object.assign(existingUser, input);
      return toUser(existingUser) as User;
    }

    const user = { _id: `user-${this.collections.users.length + 1}`, id: `user-${this.collections.users.length + 1}`, ...input };
    this.collections.users.push(user);

    return toUser(user) as User;
  }

  async findActiveMember(familyId: string, userId: string): Promise<FamilyMember | null> {
    return toFamilyMember(
      this.collections.family_members.find(
        (member) => member.familyId === familyId && member.userId === userId && member.status === 'active',
      ) ?? null,
    );
  }

  async createMember(input: Omit<FamilyMember, 'id'>): Promise<FamilyMember> {
    const member = { _id: `member-${this.collections.family_members.length + 1}`, id: `member-${this.collections.family_members.length + 1}`, ...input };
    this.collections.family_members.push(member);

    return toFamilyMember(member) as FamilyMember;
  }

  async consumeInviteCode(inviteCodeId: string, maxUses: number, now: Date): Promise<InviteCode | null> {
    const inviteCode = this.collections.invite_codes.find((item) => item.id === inviteCodeId || item._id === inviteCodeId);

    if (!inviteCode || inviteCode.status !== 'active' || inviteCode.usedCount >= maxUses) {
      return null;
    }

    inviteCode.usedCount += 1;
    inviteCode.updatedAt = now;

    return toInviteCode(inviteCode);
  }
}

class CloudBaseInviteAuthRepository {
  constructor(private readonly db: CloudFunctionDb) {}

  async findInviteCodeByHash(codeHash: string): Promise<InviteCode | null> {
    const { data } = await this.collection('invite_codes').where({ codeHash }).get();
    return toInviteCode(data[0] ?? null);
  }

  async findFamily(familyId: string): Promise<Family | null> {
    const { data } = await this.collection('families').where({ id: familyId }).get();
    return toFamily(data[0] ?? null);
  }

  async saveUser(input: Omit<User, 'id'>): Promise<User> {
    const users = this.collection('users');
    const { data } = await users.where({ openId: input.openId }).get();
    const existingUser = data[0];

    if (existingUser) {
      const userId = getRecordId(existingUser);
      await users.doc(userId).update({ ...input, id: userId });

      return { id: userId, ...input };
    }

    const created = await users.add(input);
    const userId = created.id ?? created._id;

    if (!userId) {
      throw new Error('USER_CREATE_FAILED');
    }

    await users.doc(userId).update({ id: userId });

    return { id: userId, ...input };
  }

  async findActiveMember(familyId: string, userId: string): Promise<FamilyMember | null> {
    const { data } = await this.collection('family_members').where({ familyId, userId, status: 'active' }).get();
    return toFamilyMember(data[0] ?? null);
  }

  async createMember(input: Omit<FamilyMember, 'id'>): Promise<FamilyMember> {
    const members = this.collection('family_members');
    const created = await members.add(input);
    const memberId = created.id ?? created._id;

    if (!memberId) {
      throw new Error('MEMBER_CREATE_FAILED');
    }

    await members.doc(memberId).update({ id: memberId });

    return { id: memberId, ...input };
  }

  async consumeInviteCode(inviteCodeId: string, maxUses: number, now: Date): Promise<InviteCode | null> {
    const inviteCodes = this.collection('invite_codes');
    const { updated } = await inviteCodes
      .where({ id: inviteCodeId, status: 'active', usedCount: this.command.lt(maxUses) })
      .update({ usedCount: this.command.inc(1), updatedAt: now });

    if (!updated) {
      return null;
    }

    const { data } = await inviteCodes.where({ id: inviteCodeId }).get();
    return toInviteCode(data[0] ?? null);
  }

  private collection<T = Record<string, unknown>>(name: string): CloudBaseCollection<T> {
    if (!this.db.collection) {
      throw new Error('CLOUDBASE_DB_NOT_CONFIGURED');
    }

    return this.db.collection<T>(name);
  }

  private get command() {
    if (!this.db.command) {
      throw new Error('CLOUDBASE_DB_COMMAND_NOT_CONFIGURED');
    }

    return this.db.command;
  }
}

function toInviteCode(input: Record<string, any> | null): InviteCode | null {
  if (!input) {
    return null;
  }

  return {
    id: input.id ?? input._id,
    familyId: input.familyId,
    codeHash: input.codeHash,
    role: input.role,
    status: input.status,
    expiresAt: new Date(input.expiresAt),
    maxUses: input.maxUses,
    usedCount: input.usedCount,
    createdBy: input.createdBy,
    createdAt: new Date(input.createdAt),
    updatedAt: new Date(input.updatedAt),
  };
}

function toFamily(input: Record<string, any> | null): Family | null {
  if (!input) {
    return null;
  }

  return {
    id: input.id ?? input._id,
    name: input.name,
    createdBy: input.createdBy,
    createdAt: new Date(input.createdAt),
    updatedAt: new Date(input.updatedAt),
  };
}

function toUser(input: Record<string, any> | null): User | null {
  if (!input) {
    return null;
  }

  return {
    id: input.id ?? input._id,
    openId: input.openId,
    nickname: input.nickname,
    avatarUrl: input.avatarUrl,
    defaultFamilyId: input.defaultFamilyId,
    createdAt: new Date(input.createdAt),
    updatedAt: new Date(input.updatedAt),
  };
}

function toFamilyMember(input: Record<string, any> | null): FamilyMember | null {
  if (!input) {
    return null;
  }

  return {
    id: input.id ?? input._id,
    familyId: input.familyId,
    userId: input.userId,
    role: input.role,
    status: input.status,
    createdAt: new Date(input.createdAt),
  };
}

function getRecordId(input: Record<string, any>): string {
  const id = input.id ?? input._id;

  if (!id) {
    throw new Error('DOCUMENT_ID_MISSING');
  }

  return id;
}
