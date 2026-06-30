import type {
  Family,
  FamilyMember,
  InviteCode,
  LoginWithInviteCodeInput,
  LoginWithInviteCodeResult,
  User,
} from '@/types';

export type InviteLoginErrorCode =
  | 'INVITE_CODE_REQUIRED'
  | 'INVITE_CODE_INVALID'
  | 'INVITE_CODE_DISABLED'
  | 'INVITE_CODE_EXPIRED'
  | 'INVITE_CODE_LIMIT_REACHED';

export class InviteLoginError extends Error {
  readonly code: InviteLoginErrorCode;

  constructor(code: InviteLoginErrorCode) {
    super(code);
    this.name = 'InviteLoginError';
    this.code = code;
  }
}

export interface InviteAuthRepository {
  findInviteCodeByHash(codeHash: string): Promise<InviteCode | null>;
  findFamily(familyId: string): Promise<Family | null>;
  saveUser(input: Omit<User, 'id'>): Promise<User>;
  findActiveMember(familyId: string, userId: string): Promise<FamilyMember | null>;
  createMember(input: Omit<FamilyMember, 'id'>): Promise<FamilyMember>;
  updateInviteCode(input: InviteCode): Promise<InviteCode>;
}

interface CreateInviteAuthServiceOptions {
  repository: InviteAuthRepository;
  now: () => Date;
  hashInviteCode: (inviteCode: string) => string;
}

export interface InviteAuthService {
  loginWithInviteCode(input: LoginWithInviteCodeInput): Promise<LoginWithInviteCodeResult>;
}

interface LoginWithInviteCodeHandlerInput {
  input: LoginWithInviteCodeInput;
}

interface EnsureFamilyMemberInput {
  repository: InviteAuthRepository;
  familyId: string;
  user: User;
  inviteCode: InviteCode;
  now: Date;
}

export function createInviteAuthService(options: CreateInviteAuthServiceOptions): InviteAuthService {
  return {
    async loginWithInviteCode(input: LoginWithInviteCodeInput): Promise<LoginWithInviteCodeResult> {
      const normalizedCode = normalizeInviteCode(input.inviteCode);

      if (!normalizedCode) {
        throw new InviteLoginError('INVITE_CODE_REQUIRED');
      }

      const now = options.now();
      const codeHash = options.hashInviteCode(normalizedCode);
      const inviteCode = await options.repository.findInviteCodeByHash(codeHash);
      assertInviteCodeUsable(inviteCode, now);

      const family = await options.repository.findFamily(inviteCode.familyId);

      if (!family) {
        throw new InviteLoginError('INVITE_CODE_INVALID');
      }

      const user = await options.repository.saveUser({
        openId: createInviteUserOpenId(inviteCode),
        nickname: createNickname(input.displayName),
        avatarUrl: '',
        defaultFamilyId: family.id,
        createdAt: now,
        updatedAt: now,
      });

      await ensureFamilyMember({ repository: options.repository, familyId: family.id, user, inviteCode, now });
      await options.repository.updateInviteCode({ ...inviteCode, usedCount: inviteCode.usedCount + 1, updatedAt: now });

      return { user, defaultFamilyId: family.id, needsOnboarding: false };
    },
  };
}

export function createLoginWithInviteCodeHandler(service: Pick<InviteAuthService, 'loginWithInviteCode'>) {
  return (request: LoginWithInviteCodeHandlerInput): Promise<LoginWithInviteCodeResult> => {
    return service.loginWithInviteCode({
      inviteCode: request.input.inviteCode,
      displayName: request.input.displayName,
    });
  };
}

async function ensureFamilyMember(input: EnsureFamilyMemberInput): Promise<void> {
  const existingMember = await input.repository.findActiveMember(input.familyId, input.user.id);

  if (existingMember) {
    return;
  }

  await input.repository.createMember({
    familyId: input.familyId,
    userId: input.user.id,
    role: input.inviteCode.role,
    status: 'active',
    createdAt: input.now,
  });
}

function normalizeInviteCode(inviteCode: string): string {
  return inviteCode.trim().toUpperCase();
}

function createInviteUserOpenId(inviteCode: InviteCode): string {
  return `invite:${inviteCode.id}:${inviteCode.usedCount + 1}`;
}

function createNickname(displayName: string | undefined): string {
  const nickname = displayName?.trim();

  if (nickname) {
    return nickname;
  }

  return '家庭成员';
}

function assertInviteCodeUsable(inviteCode: InviteCode | null, now: Date): asserts inviteCode is InviteCode {
  if (!inviteCode) {
    throw new InviteLoginError('INVITE_CODE_INVALID');
  }

  if (inviteCode.status === 'disabled') {
    throw new InviteLoginError('INVITE_CODE_DISABLED');
  }

  if (inviteCode.expiresAt < now) {
    throw new InviteLoginError('INVITE_CODE_EXPIRED');
  }

  if (inviteCode.usedCount >= inviteCode.maxUses) {
    throw new InviteLoginError('INVITE_CODE_LIMIT_REACHED');
  }
}
