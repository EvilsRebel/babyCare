import type { Child, FamilyMember } from '@/types';
import { ServerError } from './family';
import { createChildService, createSaveChildHandler } from './children';

describe('children service', () => {
  it('creates a child with familyId and active status', async () => {
    const repository = createMemoryChildRepository({
      members: [createMember({ familyId: 'family-1', userId: 'user-1' })],
    });
    const service = createChildService({ repository, now: createNow() });

    const child = await service.saveChild({
      userId: 'user-1',
      familyId: 'family-1',
      name: '小朋友',
      avatar: '#ffd166',
      status: 'active',
    });

    expect(child).toEqual(
      expect.objectContaining({
        familyId: 'family-1',
        name: '小朋友',
        avatar: '#ffd166',
        status: 'active',
      }),
    );
    expect(repository.children).toHaveLength(1);
  });

  it('updates an existing child in the same family', async () => {
    const repository = createMemoryChildRepository({
      members: [createMember({ familyId: 'family-1', userId: 'user-1' })],
      children: [createChild({ id: 'child-1', familyId: 'family-1', name: '旧名字' })],
    });
    const service = createChildService({ repository, now: createNow() });

    const child = await service.saveChild({
      userId: 'user-1',
      familyId: 'family-1',
      childId: 'child-1',
      name: '新名字',
      avatar: '#118ab2',
      status: 'active',
    });

    expect(child.name).toBe('新名字');
    expect(repository.children).toHaveLength(1);
  });

  it('rejects empty child names', async () => {
    const repository = createMemoryChildRepository({
      members: [createMember({ familyId: 'family-1', userId: 'user-1' })],
    });
    const service = createChildService({ repository, now: createNow() });

    await expect(
      service.saveChild({
        userId: 'user-1',
        familyId: 'family-1',
        name: '   ',
        avatar: '#ffd166',
        status: 'active',
      }),
    ).rejects.toThrow(new ServerError('VALIDATION_ERROR'));
  });

  it('rejects cross-family access before saving', async () => {
    const repository = createMemoryChildRepository({
      members: [createMember({ familyId: 'family-1', userId: 'user-1' })],
    });
    const service = createChildService({ repository, now: createNow() });

    await expect(
      service.saveChild({
        userId: 'user-1',
        familyId: 'family-2',
        name: '小朋友',
        avatar: '#ffd166',
        status: 'active',
      }),
    ).rejects.toThrow(new ServerError('FORBIDDEN'));
    expect(repository.children).toHaveLength(0);
  });
});

describe('children.saveChild handler', () => {
  it('uses session userId and delegates to child service', async () => {
    const child = createChild({ familyId: 'family-1', name: '小朋友' });
    const service = {
      saveChild: jest.fn().mockResolvedValue(child),
    };
    const handler = createSaveChildHandler(service);

    const result = await handler({
      userId: 'session-user',
      input: {
        familyId: 'family-1',
        name: '小朋友',
        avatar: '#ffd166',
        status: 'active',
        userId: 'request-user',
      } as never,
    });

    expect(result).toBe(child);
    expect(service.saveChild).toHaveBeenCalledWith({
      userId: 'session-user',
      familyId: 'family-1',
      name: '小朋友',
      avatar: '#ffd166',
      status: 'active',
    });
  });
});

function createMemoryChildRepository(initial: Partial<MemoryChildRepository> = {}): MemoryChildRepository {
  return {
    children: initial.children ?? [],
    members: initial.members ?? [],
    async saveChild(input) {
      if (input.childId) {
        const existing = this.children.find((child) => child.id === input.childId && child.familyId === input.familyId);

        if (existing) {
          Object.assign(existing, {
            name: input.name,
            avatar: input.avatar,
            status: input.status,
            updatedAt: input.updatedAt,
          });

          return existing;
        }
      }

      const child = createChild({
        id: `child-${this.children.length + 1}`,
        familyId: input.familyId,
        name: input.name,
        avatar: input.avatar,
        status: input.status,
        createdAt: input.createdAt,
        updatedAt: input.updatedAt,
      });
      this.children.push(child);

      return child;
    },
    async findActiveMember(familyId, userId) {
      return this.members.find((member) => member.familyId === familyId && member.userId === userId && member.status === 'active') ?? null;
    },
  };
}

interface MemoryChildRepository {
  children: Child[];
  members: FamilyMember[];
  saveChild(input: {
    familyId: string;
    childId?: string;
    name: string;
    avatar: string;
    status: 'active' | 'disabled';
    createdAt: Date;
    updatedAt: Date;
  }): Promise<Child>;
  findActiveMember(familyId: string, userId: string): Promise<FamilyMember | null>;
}

function createNow() {
  return () => new Date('2026-01-01T00:00:00.000Z');
}

function createChild(input: Partial<Child> & Pick<Child, 'familyId' | 'name'>): Child {
  return {
    id: 'child-1',
    avatar: '#ffd166',
    status: 'active',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    ...input,
  };
}

function createMember(input: Partial<FamilyMember> & Pick<FamilyMember, 'familyId' | 'userId'>): FamilyMember {
  return {
    id: `member-${input.familyId}-${input.userId}`,
    role: 'admin',
    status: 'active',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    ...input,
  };
}
