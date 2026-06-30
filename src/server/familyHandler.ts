import type { Family } from '@/types';

interface CreateFamilyService {
  createFamily(input: { userId: string; name: string }): Promise<Family>;
}

interface CreateFamilyHandlerInput {
  userId: string;
  input: {
    name: string;
  };
}

export function createCreateFamilyHandler(service: CreateFamilyService) {
  return (request: CreateFamilyHandlerInput): Promise<Family> => {
    return service.createFamily({
      userId: request.userId,
      name: request.input.name,
    });
  };
}
