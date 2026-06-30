describe('defaultApiClient', () => {
  beforeEach(() => {
    jest.resetModules();
  });

  it('uses CloudBase runtime caller for default api client', async () => {
    jest.doMock(
      '@cloudbase/js-sdk',
      () => {
        const callFunction = jest.fn().mockResolvedValue({ result: { ok: true } });
        const init = jest.fn(() => ({ callFunction }));

        return {
          __esModule: true,
          default: { init },
          init,
          __mock: { init, callFunction },
        };
      },
      { virtual: true },
    );

    let defaultApiClient: typeof import('./defaultClient').defaultApiClient | undefined;
    let sdk: { __mock: { init: jest.Mock; callFunction: jest.Mock } } | undefined;

    jest.isolateModules(() => {
      defaultApiClient = require('./defaultClient').defaultApiClient as typeof import('./defaultClient').defaultApiClient;
      sdk = jest.requireMock('@cloudbase/js-sdk') as {
        __mock: { init: jest.Mock; callFunction: jest.Mock };
      };
    });

    if (!defaultApiClient || !sdk) {
      throw new Error('default client test setup failed');
    }

    await defaultApiClient.getCurrentContext();

    expect(sdk.__mock.init).toHaveBeenCalledWith({
      env: 'kid-rewards-d4g5obllt044b249a',
    });
    expect(sdk.__mock.callFunction).toHaveBeenCalledWith({
      name: 'family.getCurrentContext',
      data: undefined,
    });
  });
});
