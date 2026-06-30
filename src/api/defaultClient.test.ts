const mockCloudBaseCallFunction = jest.fn().mockResolvedValue({ result: { ok: true } });
const mockCloudBaseInit = jest.fn(() => ({ callFunction: mockCloudBaseCallFunction }));

jest.mock('@cloudbase/js-sdk', () => ({
  __esModule: true,
  default: { init: mockCloudBaseInit },
}));

describe('defaultApiClient', () => {
  beforeEach(() => {
    mockCloudBaseCallFunction.mockClear();
    mockCloudBaseInit.mockClear();
  });

  it('uses CloudBase runtime caller for default api client', async () => {
    const { defaultApiClient } = require('./defaultClient') as typeof import('./defaultClient');

    await defaultApiClient.getCurrentContext();

    expect(mockCloudBaseInit).toHaveBeenCalledWith({
      env: 'kid-rewards-d4g5obllt044b249a',
    });
    expect(mockCloudBaseCallFunction).toHaveBeenCalledWith({
      name: 'family.getCurrentContext',
      data: undefined,
    });
  });
});
