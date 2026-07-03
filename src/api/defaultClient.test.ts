const mockCloudBaseCallFunction = jest.fn().mockResolvedValue({ result: { ok: true } });
const mockHasLoginState = jest.fn();
const mockSignInAnonymously = jest.fn().mockResolvedValue({ data: { user: { id: 'anonymous-user' } } });
const mockCloudBaseInit = jest.fn(() => ({
  auth: () => ({ hasLoginState: mockHasLoginState, signInAnonymously: mockSignInAnonymously }),
  callFunction: mockCloudBaseCallFunction,
}));

jest.mock('@cloudbase/js-sdk', () => ({
  __esModule: true,
  default: { init: mockCloudBaseInit },
}));

describe('defaultApiClient', () => {
  beforeEach(() => {
    jest.resetModules();
    mockCloudBaseCallFunction.mockClear();
    mockHasLoginState.mockReset();
    mockSignInAnonymously.mockClear();
    mockCloudBaseInit.mockClear();
  });

  it('uses CloudBase runtime caller for default api client', async () => {
    mockHasLoginState.mockReturnValue({ user: { uid: 'cloudbase-user' } });
    const { defaultApiClient } = require('./defaultClient') as typeof import('./defaultClient');

    await defaultApiClient.getCurrentContext();

    expect(mockCloudBaseInit).toHaveBeenCalledWith({
      env: 'kid-rewards-d4g5obllt044b249a',
    });
    expect(mockSignInAnonymously).not.toHaveBeenCalled();
    expect(mockCloudBaseCallFunction).toHaveBeenCalledWith({
      name: 'familyGetCurrentContext',
      data: undefined,
    });
  });

  it('signs in anonymously before calling CloudBase functions without login state', async () => {
    mockHasLoginState.mockReturnValue(null);
    const { defaultApiClient } = require('./defaultClient') as typeof import('./defaultClient');

    await defaultApiClient.loginWithInviteCode({ inviteCode: 'FAMILY2026' });

    expect(mockSignInAnonymously).toHaveBeenCalledTimes(1);
    expect(mockCloudBaseCallFunction).toHaveBeenCalledWith({
      name: 'authLoginWithInviteCode',
      data: { inviteCode: 'FAMILY2026' },
    });
  });
});
