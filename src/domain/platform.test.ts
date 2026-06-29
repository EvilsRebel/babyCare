import { getSupportedPlatforms } from './platform';

describe('getSupportedPlatforms', () => {
  it('returns ios and android only', () => {
    expect(getSupportedPlatforms()).toEqual(['ios', 'android']);
  });
});
