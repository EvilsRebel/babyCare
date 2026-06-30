import type { Child, FamilyMember, RecordStatus, SaveChildInput } from '@/types';

import { assertFamilyMember, ServerError } from './family';

export interface ChildRepository {
  saveChild(input: {
    familyId: string;
    childId?: string;
    name: string;
    avatar: string;
    status: RecordStatus;
    createdAt: Date;
    updatedAt: Date;
  }): Promise<Child>;
  findActiveMember(familyId: string, userId: string): Promise<FamilyMember | null>;
}

interface CreateChildServiceOptions {
  repository: ChildRepository;
  now: () => Date;
}

interface SaveChildServiceInput extends SaveChildInput {
  userId: string;
}

interface SaveChildService {
  saveChild(input: SaveChildServiceInput): Promise<Child>;
}

interface SaveChildHandlerInput {
  userId: string;
  input: SaveChildInput;
}

export function createChildService(options: CreateChildServiceOptions): SaveChildService {
  return {
    async saveChild(input: SaveChildServiceInput): Promise<Child> {
      const name = input.name.trim();

      if (!name) {
        throw new ServerError('VALIDATION_ERROR');
      }

      await assertFamilyMember({ repository: options.repository, userId: input.userId, familyId: input.familyId });

      const now = options.now();

      return options.repository.saveChild({
        familyId: input.familyId,
        childId: input.childId,
        name,
        avatar: input.avatar,
        status: input.status,
        createdAt: now,
        updatedAt: now,
      });
    },
  };
}

export function createSaveChildHandler(service: SaveChildService) {
  return (request: SaveChildHandlerInput): Promise<Child> => {
    return service.saveChild({
      userId: request.userId,
      familyId: request.input.familyId,
      childId: request.input.childId,
      name: request.input.name,
      avatar: request.input.avatar,
      status: request.input.status,
    });
  };
}
