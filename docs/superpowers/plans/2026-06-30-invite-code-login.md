# 邀请码登录 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将首版登录方式从微信登录调整为 CloudBase 邀请码登录。

**Architecture:** 前端登录页只通过 `ApiClient` 调用 `auth.loginWithInviteCode`。服务端新增邀请登录 service 和 handler，通过 repository interface 查询 `invite_codes`、创建用户、绑定家庭成员，后续业务函数继续复用 `assertFamilyMember` 做家庭隔离。邀请码 hash 由服务端注入的 `hashInviteCode` 函数计算，service 不依赖 CloudBase SDK。

**Tech Stack:** Expo、React Native、TypeScript、React Navigation、Jest、CloudBase 云函数边界、CloudBase 数据库集合。

## Global Constraints

- 当前版本只面向 iOS 和 Android。
- 当前版本使用 CloudBase + 邀请码登录，不接微信开放平台登录。
- CloudBase 环境 ID：`kid-rewards-d4g5obllt044b249a`。
- 所有业务数据必须按 `familyId` 隔离。
- App 页面不得直接访问 CloudBase 数据库或 CloudBase SDK。
- 前端不能通过请求体指定登录目标家庭；登录目标家庭只能来自服务端邀请码记录。
- 邀请码只存 `codeHash`，不存明文。
- 邀请码必须支持停用、过期和使用次数限制。
- 表单校验使用内联提示，不使用 toast。
- 每完成一个任务并验证通过后创建一次提交，提交标题使用中文。

---

## File Structure

- Modify: `src/types/domain.ts` — 增加邀请码领域类型，允许普通家庭成员角色，调整用户身份字段注释。
- Modify: `src/types/api.ts` — 增加邀请码登录请求和响应类型，扩展 `ApiClient`。
- Modify: `src/types/domain.test.ts` — 编译期类型表面测试覆盖邀请码类型和 `member` 角色。
- Modify: `src/api/cloudFunctions.ts` — 增加 `auth.loginWithInviteCode` 云函数名，登录页改完后移除旧微信云函数名。
- Modify: `src/api/client.ts` — 将 `ApiClient.loginWithInviteCode` 映射到云函数，登录页改完后移除旧微信映射。
- Modify: `src/api/client.test.ts` — 验证 API client 映射。
- Modify: `src/api/provider.test.tsx` — fake client 补齐新方法。
- Create: `src/server/auth.ts` — 邀请码登录 service、错误类型、handler。
- Create: `src/server/auth.test.ts` — 邀请码登录服务和 handler 测试。
- Modify: `src/screens/LoginScreen.tsx` — 微信按钮改为邀请码表单。
- Modify: `src/screens/LoginScreen.test.tsx` — 邀请码登录 UI 和交互测试。
- Modify: `src/screens/EntryScreen.test.tsx` — fake client 补齐新方法。
- Modify: `src/screens/OnboardingScreen.test.tsx` — fake client 补齐新方法。
- Modify: `src/screens/SettingsScreen.test.tsx` — fake client 补齐新方法。
- Modify: `.kiro/specs/kid-rewards-app/requirements.md` — 首版登录需求从微信改为邀请码。
- Modify: `.kiro/specs/kid-rewards-app/design.md` — 架构和数据模型改为邀请码登录。
- Modify: `.kiro/specs/kid-rewards-app/tasks.md` — 已完成任务描述和全局约束改为邀请码登录。
- Modify: `.kiro/specs/kid-rewards-app/release-prep.md` — 发布前置事项改为邀请码准备。

---

### Task 1: 共享类型和 API 契约

**Files:**
- Modify: `src/types/domain.ts`
- Modify: `src/types/api.ts`
- Modify: `src/types/domain.test.ts`
- Modify: `src/api/cloudFunctions.ts`
- Modify: `src/api/client.ts`
- Modify: `src/api/client.test.ts`
- Modify: `src/api/provider.test.tsx`
- Modify: `src/screens/EntryScreen.test.tsx`
- Modify: `src/screens/OnboardingScreen.test.tsx`
- Modify: `src/screens/SettingsScreen.test.tsx`

**Interfaces:**
- Consumes: existing `LoginResult`, `User`, `FamilyMember`, `ApiClient`, `CloudFunctionName`.
- Produces: `InviteCode`, `InviteCodeStatus`, `LoginWithInviteCodeInput`, `LoginWithInviteCodeResult`, `ApiClient.loginWithInviteCode(input)`.

- [ ] **Step 1: Write failing API client test**

In `src/api/client.test.ts`, update imports and the first test:

```ts
import type { CreateFamilyInput, LoginResult, LoginWithInviteCodeInput } from '@/types';
import { createApiClient } from './client';
import type { CloudFunctionCaller, CloudFunctionName } from './cloudFunctions';

describe('createApiClient', () => {
  it('maps auth and context methods to cloud functions', async () => {
    const calls: Array<{ name: CloudFunctionName; data: unknown }> = [];
    const apiClient = createApiClient(createFakeCaller(calls));
    const inviteInput: LoginWithInviteCodeInput = { inviteCode: 'FAMILY2026', displayName: '妈妈' };

    await apiClient.loginWithInviteCode(inviteInput);
    await apiClient.getCurrentContext();

    expect(calls).toEqual([
      { name: 'auth.loginWithInviteCode', data: inviteInput },
      { name: 'family.getCurrentContext', data: undefined },
    ]);
  });
```

Also change `createResult` auth branch in the same file:

```ts
function createResult(name: CloudFunctionName): unknown {
  if (name === 'auth.loginWithInviteCode') {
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
```

- [ ] **Step 2: Run API client test to verify RED**

Run:

```bash
npm test -- src/api/client.test.ts --runInBand
```

Expected: FAIL with TypeScript/runtime error showing `loginWithInviteCode` or `auth.loginWithInviteCode` is missing.

- [ ] **Step 3: Update domain types**

In `src/types/domain.ts`, replace the role type and `User` comments, then add `InviteCode` after `FamilyMember`:

```ts
export type EventType = 'reward' | 'penalty' | 'consume' | 'adjustment';
export type ReasonEventType = Exclude<EventType, 'adjustment'>;
export type BalanceDirection = 'increase' | 'decrease';
export type RecordStatus = 'active' | 'disabled';
export type FamilyMemberRole = 'admin' | 'member';
export type InviteCodeStatus = RecordStatus;

export interface User {
  /** 用户 ID */
  id: string;
  /** 登录身份标识 */
  openId: string;
  /** 用户昵称 */
  nickname: string;
  /** 用户头像地址 */
  avatarUrl: string;
  /** 默认家庭 ID */
  defaultFamilyId: string;
  /** 创建时间 */
  createdAt: Date;
  /** 更新时间 */
  updatedAt: Date;
}
```

Add after `FamilyMember`:

```ts
export interface InviteCode {
  /** 邀请码记录 ID */
  id: string;
  /** 所属家庭 ID */
  familyId: string;
  /** 邀请码 hash */
  codeHash: string;
  /** 加入家庭后的角色 */
  role: FamilyMemberRole;
  /** 邀请码状态 */
  status: InviteCodeStatus;
  /** 过期时间 */
  expiresAt: Date;
  /** 最大使用次数 */
  maxUses: number;
  /** 已使用次数 */
  usedCount: number;
  /** 创建人用户 ID */
  createdBy: string;
  /** 创建时间 */
  createdAt: Date;
  /** 更新时间 */
  updatedAt: Date;
}
```

- [ ] **Step 4: Update API types**

In `src/types/api.ts`, add these interfaces after `LoginResult`:

```ts
export interface LoginWithInviteCodeInput {
  /** 邀请码明文 */
  inviteCode: string;
  /** 用户展示昵称 */
  displayName?: string;
}

export type LoginWithInviteCodeResult = LoginResult;
```

In `ApiClient`, add invite code login above the existing WeChat login method. Keep `loginWithWechat` in Task 1 so existing LoginScreen tests still compile until Task 3 replaces the screen:

```ts
export interface ApiClient {
  /** 使用邀请码完成登录 */
  loginWithInviteCode(input: LoginWithInviteCodeInput): Promise<LoginWithInviteCodeResult>;
  /** 使用微信完成登录 */
  loginWithWechat(): Promise<LoginResult>;
  /** 获取当前应用上下文 */
  getCurrentContext(): Promise<AppContext>;
```

- [ ] **Step 5: Update Cloud Function names and API client**

In `src/api/cloudFunctions.ts`, add `auth.loginWithInviteCode` above `auth.loginWithWechat`:

```ts
export type CloudFunctionName =
  | 'auth.loginWithInviteCode'
  | 'auth.loginWithWechat'
  | 'family.getCurrentContext'
```

In `src/api/client.ts`, update imports:

```ts
  EventLog,
  LoginWithInviteCodeInput,
  LoginWithInviteCodeResult,
  LoginResult,
} from '@/types';
```

Add the invite login method above the existing WeChat method in `createApiClient`:

```ts
    loginWithInviteCode: (input: LoginWithInviteCodeInput) =>
      caller.callFunction<LoginWithInviteCodeResult>('auth.loginWithInviteCode', input),
    loginWithWechat: () => caller.callFunction<LoginResult>('auth.loginWithWechat'),
```

- [ ] **Step 6: Update compile-time type test**

In `src/types/domain.test.ts`, update imports:

```ts
  InviteCode,
  LoginResult,
  LoginWithInviteCodeInput,
```

Change role assignment:

```ts
    const role: FamilyMemberRole = 'member';
```

Change `user.openId` and `avatarUrl` values:

```ts
      openId: 'invite:invite-1:1',
      avatarUrl: '',
```

Add after `member`:

```ts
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
```

Add expectations near the end:

```ts
    expect(inviteCode.familyId).toBe(family.id);
    expect(loginWithInviteCodeInput.inviteCode).toBe('FAMILY2026');
```

- [ ] **Step 7: Update fake ApiClient objects**

In every fake `ApiClient` object in these files, add `loginWithInviteCode: fn,` directly above existing `loginWithWechat: fn,`:

- `src/api/provider.test.tsx`
- `src/screens/EntryScreen.test.tsx`
- `src/screens/OnboardingScreen.test.tsx`
- `src/screens/SettingsScreen.test.tsx`

Keep `loginWithWechat: fn,` in Task 1 because the old login page still uses it until Task 3.

- [ ] **Step 8: Run focused tests and typecheck**

Run:

```bash
npm test -- src/api/client.test.ts src/api/provider.test.tsx src/types/domain.test.ts --runInBand
npm run typecheck
```

Expected: all tests PASS and typecheck exits 0.

- [ ] **Step 9: Commit Task 1**

Run:

```bash
git add src/types/domain.ts src/types/api.ts src/types/domain.test.ts src/api/cloudFunctions.ts src/api/client.ts src/api/client.test.ts src/api/provider.test.tsx src/screens/EntryScreen.test.tsx src/screens/OnboardingScreen.test.tsx src/screens/SettingsScreen.test.tsx
git commit -m "$(cat <<'EOF'
增加邀请码登录契约

新增邀请码登录类型和 API client 映射，为服务端和登录页改造建立统一契约。

Co-Authored-By: Claude Opus 4 <noreply@anthropic.com>
EOF
)"
```

---

### Task 2: 邀请码登录服务和 handler

**Files:**
- Create: `src/server/auth.ts`
- Create: `src/server/auth.test.ts`

**Interfaces:**
- Consumes: `InviteCode`, `LoginWithInviteCodeInput`, `LoginWithInviteCodeResult`, `User`, `Family`, `FamilyMember`.
- Produces: `createInviteAuthService(options)`, `InviteAuthRepository`, `InviteLoginError`, `createLoginWithInviteCodeHandler(service)`.
- Decision: repository exposes `saveUser(input: Omit<User, 'id'>): Promise<User>` so the service creates or updates the internal invite user without knowing DB-specific upsert syntax.

- [ ] **Step 1: Write failing service tests**

Create `src/server/auth.test.ts`:

```ts
import type { Family, FamilyMember, InviteCode, User } from '@/types';

import { InviteLoginError, createInviteAuthService, createLoginWithInviteCodeHandler } from './auth';
import type { InviteLoginErrorCode } from './auth';

describe('invite auth service', () => {
  it('creates user, binds family member and consumes invite code', async () => {
    const repository = createMemoryInviteAuthRepository({
      families: [createFamily({ id: 'family-1' })],
      inviteCodes: [createInviteCode({ id: 'invite-1', familyId: 'family-1', codeHash: 'hash:FAMILY2026' })],
    });
    const service = createInviteAuthService({ repository, now: createNow(), hashInviteCode: createHash });

    const result = await service.loginWithInviteCode({ inviteCode: ' family2026 ', displayName: '妈妈' });

    expect(result.defaultFamilyId).toBe('family-1');
    expect(result.needsOnboarding).toBe(false);
    expect(result.user).toEqual(
      expect.objectContaining({
        id: 'user-1',
        openId: 'invite:invite-1:1',
        nickname: '妈妈',
        avatarUrl: '',
        defaultFamilyId: 'family-1',
      }),
    );
    expect(repository.members).toEqual([
      expect.objectContaining({ familyId: 'family-1', userId: 'user-1', role: 'member', status: 'active' }),
    ]);
    expect(repository.inviteCodes[0]?.usedCount).toBe(1);
  });

  it('updates existing invite user when the generated login identity already exists', async () => {
    const existingUser = createUser({
      id: 'user-existing',
      openId: 'invite:invite-1:1',
      nickname: '旧昵称',
      defaultFamilyId: 'family-1',
    });
    const repository = createMemoryInviteAuthRepository({
      users: [existingUser],
      families: [createFamily({ id: 'family-1' })],
      members: [createMember({ familyId: 'family-1', userId: 'user-existing', role: 'member', status: 'active', createdAt: createNow()() })],
      inviteCodes: [createInviteCode({ id: 'invite-1', familyId: 'family-1', codeHash: 'hash:FAMILY2026' })],
    });
    const service = createInviteAuthService({ repository, now: createNow(), hashInviteCode: createHash });

    const result = await service.loginWithInviteCode({ inviteCode: 'FAMILY2026', displayName: '新昵称' });

    expect(result.user.id).toBe('user-existing');
    expect(result.user.nickname).toBe('新昵称');
    expect(repository.users).toHaveLength(1);
    expect(repository.members).toHaveLength(1);
  });

  it.each<[string, InviteLoginErrorCode]>([
    [' ', 'INVITE_CODE_REQUIRED'],
    ['missing', 'INVITE_CODE_INVALID'],
  ])('rejects unusable code %s with %s', async (inviteCode, errorCode) => {
    const repository = createMemoryInviteAuthRepository({ families: [createFamily({ id: 'family-1' })] });
    const service = createInviteAuthService({ repository, now: createNow(), hashInviteCode: createHash });

    await expect(service.loginWithInviteCode({ inviteCode })).rejects.toThrow(new InviteLoginError(errorCode));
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

    await expect(service.loginWithInviteCode({ inviteCode: 'FAMILY2026' })).rejects.toThrow(new InviteLoginError(errorCode));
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
    } as unknown as { inviteCode: string });

    expect(result.defaultFamilyId).toBe('family-1');
    expect(repository.members[0]?.familyId).toBe('family-1');
  });
});

describe('invite auth handler', () => {
  it('passes only invite login input to service', async () => {
    const result = createLoginResult();
    const service = {
      loginWithInviteCode: jest.fn().mockResolvedValue(result),
    };

    await createLoginWithInviteCodeHandler(service)({
      input: { inviteCode: 'FAMILY2026', displayName: '妈妈', familyId: 'family-2' } as unknown as {
        inviteCode: string;
        displayName?: string;
      },
    });

    expect(service.loginWithInviteCode).toHaveBeenCalledWith({ inviteCode: 'FAMILY2026', displayName: '妈妈' });
  });
});

function createMemoryInviteAuthRepository(initial: Partial<MemoryInviteAuthRepository> = {}): MemoryInviteAuthRepository {
  return {
    users: initial.users ?? [],
    families: initial.families ?? [],
    members: initial.members ?? [],
    inviteCodes: initial.inviteCodes ?? [],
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
    async updateInviteCode(input) {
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
  findInviteCodeByHash(codeHash: string): Promise<InviteCode | null>;
  findFamily(familyId: string): Promise<Family | null>;
  saveUser(input: Omit<User, 'id'>): Promise<User>;
  findActiveMember(familyId: string, userId: string): Promise<FamilyMember | null>;
  createMember(input: Omit<FamilyMember, 'id'>): Promise<FamilyMember>;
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
    openId: 'invite:invite-1:1',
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
```

- [ ] **Step 2: Run service tests to verify RED**

Run:

```bash
npm test -- src/server/auth.test.ts --runInBand
```

Expected: FAIL with `Cannot find module './auth'`.

- [ ] **Step 3: Implement invite auth service**

Create `src/server/auth.ts`:

```ts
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

interface EnsureFamilyMemberInput {
  repository: InviteAuthRepository;
  familyId: string;
  user: User;
  inviteCode: InviteCode;
  now: Date;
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
```

- [ ] **Step 4: Run service tests to verify GREEN**

Run:

```bash
npm test -- src/server/auth.test.ts --runInBand
npm run typecheck
```

Expected: test PASS and typecheck exits 0.

- [ ] **Step 5: Commit Task 2**

Run:

```bash
git add src/server/auth.ts src/server/auth.test.ts
git commit -m "$(cat <<'EOF'
实现邀请码登录服务

新增邀请码校验、用户创建、家庭成员绑定和登录 handler，保持服务层不依赖 CloudBase SDK。

Co-Authored-By: Claude Opus 4 <noreply@anthropic.com>
EOF
)"
```

---

### Task 3: 邀请码登录页面

**Files:**
- Modify: `src/screens/LoginScreen.tsx`
- Modify: `src/screens/LoginScreen.test.tsx`

**Interfaces:**
- Consumes: `ApiClient.loginWithInviteCode(input)`, `LoginResult`.
- Produces: 登录页邀请码输入、昵称输入、内联错误、成功回调。

- [ ] **Step 1: Replace LoginScreen tests with invite code behavior**

Replace `src/screens/LoginScreen.test.tsx` with:

```tsx
import { Button, Text, TextInput } from 'react-native';
import { act, create, ReactTestInstance } from 'react-test-renderer';

import { ApiClientProvider } from '@/api';
import type { ApiClient, LoginResult } from '@/types';
import { LoginScreen } from './LoginScreen';

describe('LoginScreen', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    act(() => {
      jest.runOnlyPendingTimers();
    });
    jest.useRealTimers();
  });

  it('renders app intro and invite code login form', () => {
    const tree = renderLoginScreen();

    expect(findText(tree.root, '小朋友奖惩')).toHaveLength(1);
    expect(findText(tree.root, '输入家庭邀请码后记录奖励、惩罚、消费和余额。')).toHaveLength(1);
    expect(findInput(tree.root, '邀请码')).toBeTruthy();
    expect(findInput(tree.root, '昵称（可选）')).toBeTruthy();
    expect(tree.root.findByProps({ title: '进入家庭' })).toBeTruthy();
  });

  it('shows inline validation when invite code is empty', async () => {
    const apiClient = createFakeApiClient();
    const tree = renderLoginScreen(apiClient);
    const button = findButton(tree.root, '进入家庭');

    await act(async () => {
      await button.props.onPress();
    });

    expect(findText(tree.root, '请输入邀请码')).toHaveLength(1);
    expect(apiClient.loginWithInviteCode).not.toHaveBeenCalled();
  });

  it('shows loading state while invite login is pending', () => {
    const apiClient = createFakeApiClient({
      loginWithInviteCode: jest.fn(() => new Promise<LoginResult>(() => undefined)),
    });
    const tree = renderLoginScreen(apiClient);
    const inviteInput = findInput(tree.root, '邀请码');
    const button = findButton(tree.root, '进入家庭');

    act(() => {
      inviteInput.props.onChangeText('FAMILY2026');
    });
    act(() => {
      button.props.onPress();
    });

    expect(findText(tree.root, '登录中...')).toHaveLength(1);
    expect(tree.root.findByProps({ title: '进入家庭' }).props.disabled).toBe(true);
  });

  it('notifies parent when invite login succeeds', async () => {
    const loginResult = createLoginResult();
    const apiClient = createFakeApiClient({ loginWithInviteCode: jest.fn().mockResolvedValue(loginResult) });
    const onLoginSuccess = jest.fn();
    const tree = renderLoginScreen(apiClient, onLoginSuccess);

    act(() => {
      findInput(tree.root, '邀请码').props.onChangeText(' FAMILY2026 ');
    });
    act(() => {
      findInput(tree.root, '昵称（可选）').props.onChangeText(' 妈妈 ');
    });
    await act(async () => {
      await findButton(tree.root, '进入家庭').props.onPress();
    });

    expect(apiClient.loginWithInviteCode).toHaveBeenCalledWith({ inviteCode: 'FAMILY2026', displayName: '妈妈' });
    expect(onLoginSuccess).toHaveBeenCalledWith(loginResult);
  });

  it.each([
    ['INVITE_CODE_INVALID', '邀请码不存在'],
    ['INVITE_CODE_EXPIRED', '邀请码已过期'],
    ['INVITE_CODE_DISABLED', '邀请码已停用'],
    ['INVITE_CODE_LIMIT_REACHED', '邀请码使用次数已满'],
  ])('maps %s to inline error', async (code, message) => {
    const apiClient = createFakeApiClient({ loginWithInviteCode: jest.fn().mockRejectedValue({ code }) });
    const tree = renderLoginScreen(apiClient);

    act(() => {
      findInput(tree.root, '邀请码').props.onChangeText('FAMILY2026');
    });
    await act(async () => {
      await findButton(tree.root, '进入家庭').props.onPress();
    });

    expect(findText(tree.root, message)).toHaveLength(1);
    expect(tree.root.findByProps({ title: '重新进入' })).toBeTruthy();
  });
});

function renderLoginScreen(apiClient = createFakeApiClient(), onLoginSuccess = jest.fn()) {
  return create(
    <ApiClientProvider apiClient={apiClient}>
      <LoginScreen onLoginSuccess={onLoginSuccess} />
    </ApiClientProvider>,
  );
}

function findButton(root: ReactTestInstance, title: string) {
  return root.findAllByType(Button).find((node) => node.props.title === title) as ReactTestInstance & {
    props: { onPress: () => Promise<void> };
  };
}

function findInput(root: ReactTestInstance, placeholder: string) {
  return root.findAllByType(TextInput).find((node) => node.props.placeholder === placeholder) as ReactTestInstance & {
    props: { onChangeText: (value: string) => void };
  };
}

function findText(root: ReactTestInstance, text: string) {
  return root.findAllByType(Text).filter((node: ReactTestInstance) => node.props.children === text);
}

function createFakeApiClient(overrides: Partial<ApiClient> = {}): ApiClient {
  const fn = jest.fn().mockResolvedValue({});

  return {
    loginWithInviteCode: fn,
    getCurrentContext: fn,
    createFamily: fn,
    saveChild: fn,
    listAssets: fn,
    saveAsset: fn,
    listReasons: fn,
    saveReason: fn,
    createEvent: fn,
    createAdjustment: fn,
    listEvents: fn,
    getBalanceSummary: fn,
    rebuildBalance: fn,
    getTrend: fn,
    ...overrides,
  };
}

function createLoginResult(): LoginResult {
  return {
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
}
```

- [ ] **Step 2: Run LoginScreen tests to verify RED**

Run:

```bash
npm test -- src/screens/LoginScreen.test.tsx --runInBand
```

Expected: FAIL because `LoginScreen` still renders WeChat login and does not call `loginWithInviteCode`.

- [ ] **Step 3: Replace LoginScreen implementation**

Replace `src/screens/LoginScreen.tsx` with:

```tsx
import { useState } from 'react';
import { Button, Text, TextInput } from 'react-native';

import { useApiClient } from '@/api';
import type { LoginResult } from '@/types';
import { StaticScreen } from './screenFactory';

interface LoginScreenProps {
  onLoginSuccess: (result: LoginResult) => void;
}

export function LoginScreen({ onLoginSuccess }: LoginScreenProps) {
  const apiClient = useApiClient();
  const [inviteCode, setInviteCode] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const hasFailed = Boolean(errorMessage);

  async function handleLogin() {
    const trimmedInviteCode = inviteCode.trim().toUpperCase();
    const trimmedDisplayName = displayName.trim();

    if (!trimmedInviteCode) {
      setErrorMessage('请输入邀请码');
      return;
    }

    setIsLoggingIn(true);
    setErrorMessage('');

    try {
      const result = await apiClient.loginWithInviteCode({
        inviteCode: trimmedInviteCode,
        displayName: trimmedDisplayName || undefined,
      });
      onLoginSuccess(result);
    } catch (error) {
      setErrorMessage(mapInviteLoginError(error));
    } finally {
      setIsLoggingIn(false);
    }
  }

  return (
    <StaticScreen
      title="小朋友奖惩"
      description="输入家庭邀请码后记录奖励、惩罚、消费和余额。"
    >
      <TextInput value={inviteCode} onChangeText={setInviteCode} placeholder="邀请码" autoCapitalize="characters" />
      <TextInput value={displayName} onChangeText={setDisplayName} placeholder="昵称（可选）" />
      {isLoggingIn ? <Text>登录中...</Text> : null}
      {errorMessage ? <Text>{errorMessage}</Text> : null}
      <Button
        title={hasFailed ? '重新进入' : '进入家庭'}
        onPress={handleLogin}
        disabled={isLoggingIn}
      />
    </StaticScreen>
  );
}

function mapInviteLoginError(error: unknown): string {
  if (hasErrorCode(error, 'INVITE_CODE_REQUIRED')) {
    return '请输入邀请码';
  }

  if (hasErrorCode(error, 'INVITE_CODE_INVALID')) {
    return '邀请码不存在';
  }

  if (hasErrorCode(error, 'INVITE_CODE_EXPIRED')) {
    return '邀请码已过期';
  }

  if (hasErrorCode(error, 'INVITE_CODE_DISABLED')) {
    return '邀请码已停用';
  }

  if (hasErrorCode(error, 'INVITE_CODE_LIMIT_REACHED')) {
    return '邀请码使用次数已满';
  }

  return '登录失败，请稍后重试';
}

function hasErrorCode(error: unknown, code: string): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === code;
}
```

- [ ] **Step 4: Remove old WeChat client contract**

After `LoginScreen` uses `loginWithInviteCode`, remove the old WeChat contract from app code.

In `src/types/api.ts`, delete this method from `ApiClient`:

```ts
  /** 使用微信完成登录 */
  loginWithWechat(): Promise<LoginResult>;
```

In `src/api/cloudFunctions.ts`, delete this union member:

```ts
  | 'auth.loginWithWechat'
```

In `src/api/client.ts`, delete `LoginResult` from imports if unused, and delete this method from `createApiClient`:

```ts
    loginWithWechat: () => caller.callFunction<LoginResult>('auth.loginWithWechat'),
```

In fake `ApiClient` objects, delete `loginWithWechat: fn,` from:

- `src/api/provider.test.tsx`
- `src/screens/EntryScreen.test.tsx`
- `src/screens/OnboardingScreen.test.tsx`
- `src/screens/LoginScreen.test.tsx`
- `src/screens/SettingsScreen.test.tsx`

- [ ] **Step 5: Run LoginScreen tests and typecheck**

Run:

```bash
npm test -- src/screens/LoginScreen.test.tsx --runInBand
npm run typecheck
```

Expected: LoginScreen tests PASS and typecheck exits 0.

- [ ] **Step 6: Run app navigation regression tests**

Run:

```bash
npm test -- src/app/AppNavigator.test.tsx src/app/MainTabs.test.tsx --runInBand
```

Expected: tests PASS. Existing `AppNavigator` still routes based on `LoginResult.defaultFamilyId` and `needsOnboarding`.

- [ ] **Step 7: Commit Task 3**

Run:

```bash
git add src/screens/LoginScreen.tsx src/screens/LoginScreen.test.tsx
git commit -m "$(cat <<'EOF'
改造邀请码登录页面

将登录页从微信入口改为邀请码表单，并补齐内联校验和错误码映射。

Co-Authored-By: Claude Opus 4 <noreply@anthropic.com>
EOF
)"
```

---

### Task 4: 项目规格和发布前置文档

**Files:**
- Modify: `.kiro/specs/kid-rewards-app/requirements.md`
- Modify: `.kiro/specs/kid-rewards-app/design.md`
- Modify: `.kiro/specs/kid-rewards-app/tasks.md`
- Modify: `.kiro/specs/kid-rewards-app/release-prep.md`

**Interfaces:**
- Consumes: confirmed design in `docs/superpowers/specs/2026-06-30-invite-code-login-design.md`.
- Produces: project specs that state invite code login as MVP path and WeChat login as non-MVP path.

- [ ] **Step 1: Update requirements login requirement**

In `.kiro/specs/kid-rewards-app/requirements.md`, make these exact replacements:

```md
后端首版使用腾讯云 CloudBase，包含邀请码登录、云函数和文档型数据库。
```

```md
- **用户**: 使用应用的家长账号，首版通过邀请码登录。
```

Replace Requirement 1 heading and source:

```md
### Requirement 1: 支持邀请码登录

**需求来源：** 用户确认首版内部使用，改为 CloudBase 邀请码登录
```

Replace Requirement 1 story:

```md
作为家长，我需要通过家庭邀请码进入应用，以便系统识别我的家庭数据并保护数据隔离。
```

Replace Requirement 1 UI description table rows with:

```md
**布局：** 登录页居中展示应用名称、说明文案、邀请码输入框、可选昵称输入框和进入家庭按钮。

<table>
<thead>
<tr><th>字段名</th><th>组件类型</th><th>数据来源</th><th>必填</th><th>校验/备注</th></tr>
</thead>
<tbody>
<tr><td>应用名称</td><td>Text</td><td>静态文案</td><td>是</td><td>展示产品用途</td></tr>
<tr><td>邀请码</td><td>TextInput</td><td>用户输入</td><td>是</td><td>不能为空；服务端校验有效、启用、未过期、未超次数</td></tr>
<tr><td>昵称</td><td>TextInput</td><td>用户输入</td><td>否</td><td>为空时服务端使用默认昵称</td></tr>
<tr><td>进入家庭</td><td>Button</td><td>CloudBase 云函数</td><td>是</td><td>未登录时展示</td></tr>
<tr><td>登录状态</td><td>Loading / Error Text</td><td>登录流程</td><td>否</td><td>展示登录中或失败原因</td></tr>
</tbody>
</table>
```

Replace Requirement 1 interactions:

```md
- 未登录用户打开应用时进入登录页。
- 用户输入邀请码后，系统调用 `auth.loginWithInviteCode` 完成校验和会话初始化。
- 登录成功后，系统进入家庭初始化或首页。
- 登录失败时，系统用表单内联错误展示原因，并允许用户重新提交。
```

Replace Requirement 1 acceptance criteria:

```md
1. WHEN 用户首次打开应用且未登录 THEN 系统 SHALL 展示邀请码登录入口。
2. WHEN 用户提交有效邀请码 THEN 系统 SHALL 创建或更新用户资料并绑定邀请码所属家庭。
3. WHEN 用户登录成功且已有家庭 THEN 系统 SHALL 进入首页。
4. WHEN 用户登录成功但缺少初始化数据 THEN 系统 SHALL 进入家庭初始化流程。
5. WHEN 用户退出登录或会话失效 THEN 系统 SHALL 返回登录页。
6. WHEN 用户提交无效、停用、过期或超次数的邀请码 THEN 系统 SHALL 展示对应表单内联错误。
```

Replace Requirement 17 item 3:

```md
3. WHEN 使用邀请码登录 THEN 开发者 SHALL 准备 `invite_codes` 集合和首个家庭的邀请码记录。
```

Replace Requirement Sources item 1:

```md
- Requirement 1: 用户确认首版内部使用，改为 CloudBase 邀请码登录
```

- [ ] **Step 2: Update design document auth sections**

In `.kiro/specs/kid-rewards-app/design.md`, replace overview/auth references:

```md
小朋友奖惩管理手机应用首版使用 Expo + React Native 构建 iOS / Android App，使用腾讯云 CloudBase 承载邀请码登录、云函数和文档型数据库。
```

```md
- **Auth**: 邀请码登录，CloudBase 侧维护用户身份和家庭绑定。
```

Replace `users` rows:

```md
| openId | string | 登录身份标识，邀请码登录使用内部身份标识 |
| nickname | string | 用户设置昵称或默认昵称 |
```

Add after `family_members` data model:

```md
### invite_codes

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | string | 邀请码记录 ID |
| familyId | string | 所属家庭 ID |
| codeHash | string | 邀请码 hash，不存明文 |
| role | `admin` / `member` | 加入家庭后的角色，MVP 默认 `member` |
| status | `active` / `disabled` | 邀请码状态 |
| expiresAt | Date | 过期时间 |
| maxUses | number | 最大使用次数 |
| usedCount | number | 已使用次数 |
| createdBy | string | 创建人用户 ID |
| createdAt | Date | 创建时间 |
| updatedAt | Date | 更新时间 |
```

Replace cloud function auth section:

```md
### auth.loginWithInviteCode

- 入参：`inviteCode`、可选 `displayName`。
- 出参：用户资料、默认家庭 ID、是否需要初始化家庭。
- 职责：校验邀请码、用户创建、家庭成员绑定、会话状态返回。
```

Replace LoginScreen section:

```md
### LoginScreen

- 未登录时展示邀请码输入框、可选昵称输入框和进入家庭按钮。
- 登录成功后进入初始化流程或首页。
- 登录失败时展示表单内联错误。
```

In Error Handling, extend cloud function error codes:

```md
- 邀请码登录返回明确错误码：`INVITE_CODE_REQUIRED`、`INVITE_CODE_INVALID`、`INVITE_CODE_EXPIRED`、`INVITE_CODE_DISABLED`、`INVITE_CODE_LIMIT_REACHED`。
```

In Security, add:

```md
- 邀请码只存 `codeHash`，不存明文。
- 前端不能通过请求体指定登录目标家庭；目标家庭只能来自服务端邀请码记录。
```

- [ ] **Step 3: Update task list and release prep**

In `.kiro/specs/kid-rewards-app/tasks.md`, replace goal, tech stack and constraint:

```md
**目标：** 构建小朋友奖惩应用首个 iOS / Android 版本，包含邀请码登录、家庭隔离、可配置资产、事件流水、余额摘要、日志、趋势图和反向修正事件。
```

```md
**技术栈：** Expo、React Native、TypeScript、React Navigation、CloudBase 云函数、CloudBase 数据库、邀请码登录。
```

```md
- 当前版本必须使用邀请码登录。
```

Replace task 5 block title and bullets:

```md
- [x] 5. 实现邀请码登录流程
  - 增加 `LoginScreen`，包含应用名称、说明、邀请码输入、可选昵称输入、登录按钮、loading 状态、重试状态。
  - 实现 `auth.loginWithInviteCode` 云函数契约。
  - 登录后创建或更新用户资料，并绑定邀请码所属家庭。
  - 返回当前用户、默认家庭和 `needsOnboarding` 标记。
  - 未登录用户路由到登录页。
  - 已登录但没有家庭的用户路由到初始化流程。
  - 已登录且已有家庭的用户路由到首页。
  - _关联需求：1, 2_
```

Replace task 21 微信 bullet:

```md
  - 记录邀请码登录准备事项。
```

In `.kiro/specs/kid-rewards-app/release-prep.md`, replace the `## 微信登录配置` section with:

```md
## 邀请码登录配置

- 创建 `invite_codes` 集合。
- 为首个家庭准备至少一个邀请码记录。
- 邀请码记录只保存 `codeHash`，不保存明文。
- 邀请码记录包含 `familyId`、`role`、`status`、`expiresAt`、`maxUses`、`usedCount`、`createdBy`、`createdAt`、`updatedAt`。
- 将 App 登录页接入 `auth.loginWithInviteCode` 云函数。
- 首次使用有效邀请码后创建或更新用户资料，并绑定邀请码所属家庭。

## 微信登录说明

- 当前 MVP 不接微信开放平台登录。
- 后续如需真实微信快捷登录，再准备微信开放平台移动应用、AppID、AppSecret、iOS Bundle ID、Android 包名/签名、Universal Link、官网、隐私政策和审核资料。
```

In the CloudBase section, update envId and function list lines:

```md
- 当前 CloudBase 环境 ID：`kid-rewards-d4g5obllt044b249a`。
- 创建云函数：`auth.loginWithInviteCode`、`family.getCurrentContext`、`family.createFamily`、`children.saveChild`、`assets.listAssets`、`assets.saveAsset`、`reasons.listReasons`、`reasons.saveReason`、`events.createEvent`、`events.createAdjustment`、`events.listEvents`、`balances.getSummary`、`balances.rebuildBalance`、`stats.getTrend`。
- 准备数据库集合：`users`、`families`、`family_members`、`invite_codes`、`children`、`asset_types`、`reason_codes`、`event_logs`、`balances`。
```

- [ ] **Step 4: Verify no MVP WeChat wording remains in project specs**

Run:

```bash
npm test -- src/server/auth.test.ts src/screens/LoginScreen.test.tsx src/api/client.test.ts --runInBand
npm run typecheck
```

Then search project specs:

```bash
rg "当前版本必须使用微信登录|实现微信登录流程|微信登录配置|auth.loginWithWechat|首版通过微信登录|支持微信登录" .kiro/specs/kid-rewards-app docs/superpowers/specs
```

Expected: tests PASS, typecheck exits 0, and the `rg` command finds no matches. Non-MVP explanatory text should use `微信登录说明` and must not include MVP-required WeChat wording.

- [ ] **Step 5: Run full verification**

Run:

```bash
npm test -- --runInBand
npm run typecheck
```

Expected: all tests PASS and typecheck exits 0.

- [ ] **Step 6: Commit Task 4**

Run:

```bash
git add .kiro/specs/kid-rewards-app/requirements.md .kiro/specs/kid-rewards-app/design.md .kiro/specs/kid-rewards-app/tasks.md .kiro/specs/kid-rewards-app/release-prep.md
git commit -m "$(cat <<'EOF'
更新邀请码登录准备说明

同步项目规格和发布前置事项，将首版认证路径改为 CloudBase 邀请码登录。

Co-Authored-By: Claude Opus 4 <noreply@anthropic.com>
EOF
)"
```

---

## Final Verification

After Task 4 commit, run:

```bash
npm test -- --runInBand
npm run typecheck
git status --short
```

Expected:

- Jest 全部通过。
- TypeScript 类型检查通过。
- `git status --short` 没有未提交的邀请码登录实现改动。

Manual mobile validation for iOS/Android remains blocked until Xcode Simulator, Android Emulator/adb, Expo Go, or development build environment is available.