import type { Family } from '@/types';
import { createCreateFamilyHandler } from './familyHandler';

describe('family.createFamily handler', () => {
  it('uses session userId instead of trusting request body userId', async () => {
    const family = createFamily();
    const service = {
      createFamily: jest.fn().mockResolvedValue(family),
    };
    const handler = createCreateFamilyHandler(service);

    const result = await handler({
      userId: 'session-user',
      input: { name: '我的家庭', userId: 'request-user' } as unknown as { name: string },
    });

    expect(result).toBe(family);
    expect(service.createFamily).toHaveBeenCalledWith({
      userId: 'session-user',
      name: '我的家庭',
    });
  });
});

function createFamily(): Family {
  return {
    id: 'family-1',
    name: '我的家庭',
    createdBy: 'session-user',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  };
}
