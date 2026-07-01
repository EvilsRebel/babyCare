import type { Family, FamilyMember, InviteCode, LoginWithInviteCodeResult, User } from '@/types';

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
  consumeInviteCode(inviteCodeId: string, maxUses: number, now: Date): Promise<InviteCode | null>;
}

interface CreateInviteAuthServiceOptions {
  repository: InviteAuthRepository;
  now: () => Date;
  hashInviteCode: (inviteCode: string) => string;
}

interface InviteLoginCommand {
  inviteCode: string;
  displayName?: string;
  loginIdentity: string;
}

export interface InviteAuthService {
  loginWithInviteCode(input: InviteLoginCommand): Promise<LoginWithInviteCodeResult>;
}

interface LoginWithInviteCodeHandlerInput {
  auth: {
    loginIdentity: string;
  };
  input: {
    inviteCode: string;
    displayName?: string;
  };
}

interface CreateFamilyMemberInput {
  repository: InviteAuthRepository;
  familyId: string;
  user: User;
  inviteCode: InviteCode;
  now: Date;
}

export function createInviteAuthService(options: CreateInviteAuthServiceOptions): InviteAuthService {
  return {
    async loginWithInviteCode(input: InviteLoginCommand): Promise<LoginWithInviteCodeResult> {
      const normalizedCode = normalizeInviteCode(input.inviteCode);

      if (!normalizedCode) {
        throw new InviteLoginError('INVITE_CODE_REQUIRED');
      }

      const now = options.now();
      const codeHash = options.hashInviteCode(normalizedCode);
      const inviteCode = await options.repository.findInviteCodeByHash(codeHash);
      assertInviteCodeAvailable(inviteCode, now);

      const family = await options.repository.findFamily(inviteCode.familyId);

      if (!family) {
        throw new InviteLoginError('INVITE_CODE_INVALID');
      }

      const user = await options.repository.saveUser({
        openId: input.loginIdentity,
        nickname: createNickname(input.displayName),
        avatarUrl: '',
        defaultFamilyId: family.id,
        createdAt: now,
        updatedAt: now,
      });

      const existingMember = await options.repository.findActiveMember(family.id, user.id);

      if (!existingMember) {
        const consumedInviteCode = await options.repository.consumeInviteCode(inviteCode.id, inviteCode.maxUses, now);

        if (!consumedInviteCode) {
          throw new InviteLoginError('INVITE_CODE_LIMIT_REACHED');
        }

        await createFamilyMember({ repository: options.repository, familyId: family.id, user, inviteCode, now });
      }

      return { user, defaultFamilyId: family.id, needsOnboarding: false };
    },
  };
}

export function createLoginWithInviteCodeHandler(service: Pick<InviteAuthService, 'loginWithInviteCode'>) {
  return (request: LoginWithInviteCodeHandlerInput): Promise<LoginWithInviteCodeResult> => {
    return service.loginWithInviteCode({
      inviteCode: request.input.inviteCode,
      displayName: request.input.displayName,
      loginIdentity: request.auth.loginIdentity,
    });
  };
}

async function createFamilyMember(input: CreateFamilyMemberInput): Promise<void> {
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

function createNickname(displayName: string | undefined): string {
  const nickname = displayName?.trim();

  if (nickname) {
    return nickname;
  }

  return '家庭成员';
}

function assertInviteCodeAvailable(inviteCode: InviteCode | null, now: Date): asserts inviteCode is InviteCode {
  if (!inviteCode) {
    throw new InviteLoginError('INVITE_CODE_INVALID');
  }

  if (inviteCode.status === 'disabled') {
    throw new InviteLoginError('INVITE_CODE_DISABLED');
  }

  if (inviteCode.expiresAt < now) {
    throw new InviteLoginError('INVITE_CODE_EXPIRED');
  }
}
