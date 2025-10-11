// @ts-nocheck
// Place mocks before importing the service
jest.mock('@observability/logger.js', () => ({ logger: { info: jest.fn(), error: jest.fn(), warn: jest.fn(), debug: jest.fn() } }));
jest.mock('@config/index.js', () => ({ config: { region: 'us-east-1', auth: { jwtSecret: 'secret', jwtRefreshSecret: 'refreshSecret' }, cognito: { clientId: 'client-id' }, oauth: { google: { clientId: 'g', redirectUri: 'r' } } } }));

// Mock AWS Cognito
const sendMock = jest.fn();
jest.mock('@aws-sdk/client-cognito-identity-provider', () => {
  class DummyClient { send = sendMock; constructor(){} }
  return {
    CognitoIdentityProviderClient: DummyClient,
    SignUpCommand: function(payload){ return { __type: 'SignUpCommand', payload }; },
    ConfirmSignUpCommand: function(p){ return { __type: 'ConfirmSignUpCommand', payload: p }; },
    InitiateAuthCommand: function(p){ return { __type: 'InitiateAuthCommand', payload: p }; },
    GetUserCommand: function(p){ return { __type: 'GetUserCommand', payload: p }; },
    ForgotPasswordCommand: function(p){ return { __type: 'ForgotPasswordCommand', payload: p }; },
    ConfirmForgotPasswordCommand: function(p){ return { __type: 'ConfirmForgotPasswordCommand', payload: p }; },
  };
});

// Mock jsonwebtoken namespace import
const jwtState: any = { forceExpire: false };
jest.mock('jsonwebtoken', () => ({
  sign: (p:any, secret:string, opts?:any) => {
    // we ignore real exp, but mark refresh vs access
    return `${p.type}|${p.userId}|${p.jti}|${p.sessionId}|${secret}`;
  },
  verify: (t:string, secret:string) => {
    if(jwtState.forceExpire) {
      const err: any = new Error('jwt expired');
      err.name = 'TokenExpiredError';
      throw err;
    }
    const [type,userId,jti,sessionId,sec] = t.split('|');
    if(sec !== secret) throw new Error('bad secret');
    return { type, userId, email: 'e@example.com', handle: 'h', jti, sessionId };
  }
}));

let AuthServiceClass: any;
beforeAll(async () => {
  ({ AuthService: AuthServiceClass } = await import('../../../../src/application/services/auth-service'));
});

// Simple in-memory session repository fake
class SessionRepoFake {
  store: any[] = [];
  async create(session){ this.store.push(session); }
  async findByJti(jti){ return this.store.find(s=>s.jti===jti) || null; }
  async updateLastSeen(id){ /* noop */ }
  async revoke(id){ const s=this.store.find(x=>x.id===id); if(s) s.status='REVOKED'; }
  async revokeAll(userId){ this.store.filter(s=>s.userId===userId).forEach(s=> s.status='REVOKED'); }
}

function createService(){
  const repo = new SessionRepoFake();
  const svc = new AuthServiceClass(repo as any);
  return { svc, repo };
}

describe('AuthService basic flows', () => {
  beforeEach(()=> { sendMock.mockReset(); });

  test('signUp success returns userId and confirmationRequired flag', async () => {
    sendMock.mockResolvedValueOnce({ UserSub: 'user-123', UserConfirmed: true });
    const { svc } = createService();
    const res = await svc.signUp({ email: 'e@example.com', password: 'Pass123!', handle: 'user', displayName: 'User' });
    expect(res.userId).toBe('user-123');
    expect(res.confirmationRequired).toBe(false);
  });

  test('signIn happy path creates session and returns tokens', async () => {
    // InitiateAuth
    sendMock.mockResolvedValueOnce({ AuthenticationResult: { AccessToken: 'aws-access', IdToken: 'aws-id' } });
    // GetUser
    sendMock.mockResolvedValueOnce({ UserAttributes: [ { Name: 'sub', Value: 'uid' }, { Name: 'email', Value: 'e@example.com' }, { Name: 'preferred_username', Value: 'handle' } ] });

    const { svc, repo } = createService();
    const res = await svc.signIn({ email: 'e@example.com', password: 'pw' }, { userAgent: 'ua', ipAddress: '1.1.1.1' });
    expect(res.session.userId).toBe('uid');
    expect(repo.store.length).toBe(1);
  expect(res.tokens.accessToken.startsWith('access|')).toBe(true);
  });

  test('signIn with MFA challenge throws MFARequiredError', async () => {
    sendMock.mockResolvedValueOnce({ ChallengeName: 'SMS_MFA', Session: 'sess' });
    const { svc } = createService();
    await expect(svc.signIn({ email: 'e@example.com', password: 'pw' }, { userAgent: 'ua', ipAddress: '1.1.1.1' })).rejects.toThrow('MFA verification required');
  });

  test('refreshAccessToken re-issues tokens if session active', async () => {
    // signIn flow first
    sendMock.mockResolvedValueOnce({ AuthenticationResult: { AccessToken: 'aws-access', IdToken: 'aws-id' } });
    sendMock.mockResolvedValueOnce({ UserAttributes: [ { Name: 'sub', Value: 'uid' }, { Name: 'email', Value: 'e@example.com' }, { Name: 'preferred_username', Value: 'handle' } ] });
    const { svc, repo } = createService();
    const { tokens } = await svc.signIn({ email: 'e@example.com', password: 'pw' }, { userAgent: 'ua', ipAddress: '1.1.1.1' });
    const refreshed = await svc.refreshAccessToken(tokens.refreshToken, { userAgent: 'ua', ipAddress: '1.1.1.1' });
  expect(refreshed.accessToken.startsWith('access|')).toBe(true);
  });

  test('validateAccessToken returns payload for active session', async () => {
    // signIn
    sendMock.mockResolvedValueOnce({ AuthenticationResult: { AccessToken: 'aws-access', IdToken: 'aws-id' } });
    sendMock.mockResolvedValueOnce({ UserAttributes: [ { Name: 'sub', Value: 'uid' }, { Name: 'email', Value: 'e@example.com' }, { Name: 'preferred_username', Value: 'handle' } ] });
    const { svc, repo } = createService();
    const { tokens } = await svc.signIn({ email: 'e@example.com', password: 'pw' }, { userAgent: 'ua', ipAddress: '1.1.1.1' });
    const payload = await svc.validateAccessToken(tokens.accessToken);
    expect(payload.userId).toBe('uid');
  });

  test('signOut revokes a specific session', async () => {
    sendMock.mockResolvedValueOnce({ AuthenticationResult: { AccessToken: 'aws-access', IdToken: 'aws-id' } });
    sendMock.mockResolvedValueOnce({ UserAttributes: [ { Name: 'sub', Value: 'uid' }, { Name: 'email', Value: 'e@example.com' }, { Name: 'preferred_username', Value: 'handle' } ] });
    const { svc, repo } = createService();
    const { session } = await svc.signIn({ email: 'e@example.com', password: 'pw' }, { userAgent: 'ua', ipAddress: '1.1.1.1' });
    await svc.signOut('uid', session.id);
    expect(repo.store[0].status).toBe('REVOKED');
  });

  test('signOutAllDevices revokes all user sessions', async () => {
    sendMock.mockResolvedValueOnce({ AuthenticationResult: { AccessToken: 'aws-access', IdToken: 'aws-id' } });
    sendMock.mockResolvedValueOnce({ UserAttributes: [ { Name: 'sub', Value: 'uid' }, { Name: 'email', Value: 'e@example.com' }, { Name: 'preferred_username', Value: 'handle' } ] });
    const { svc, repo } = createService();
    await svc.signIn({ email: 'e@example.com', password: 'pw' }, { userAgent: 'ua', ipAddress: '1.1.1.1' });
    await svc.signOutAllDevices('uid');
    expect(repo.store[0].status).toBe('REVOKED');
  });

  test('forgotPassword suppresses errors (always succeeds outward)', async () => {
    sendMock.mockRejectedValueOnce(new Error('not found'));
    const { svc } = createService();
    await expect(svc.forgotPassword('e@example.com')).resolves.toBeUndefined();
  });

  test('confirmForgotPassword throws on failure', async () => {
    sendMock.mockRejectedValueOnce(new Error('bad code'));
    const { svc } = createService();
    await expect(svc.confirmForgotPassword('e@example.com', 'c', 'newPw')).rejects.toThrow('Invalid confirmation code or password');
  });

  test('validateAccessToken throws TokenExpiredError when access token expired', async () => {
    sendMock.mockResolvedValueOnce({ AuthenticationResult: { AccessToken: 'aws-access', IdToken: 'aws-id' } });
    sendMock.mockResolvedValueOnce({ UserAttributes: [ { Name: 'sub', Value: 'uid' }, { Name: 'email', Value: 'e@example.com' }, { Name: 'preferred_username', Value: 'handle' } ] });
    const { svc } = createService();
    const { tokens } = await svc.signIn({ email: 'e@example.com', password: 'pw' }, { userAgent: 'ua', ipAddress: '1.1.1.1' });
    jwtState.forceExpire = true;
    await expect(svc.validateAccessToken(tokens.accessToken)).rejects.toThrow('Access token expired');
    jwtState.forceExpire = false;
  });

  test('refreshAccessToken throws UnauthorizedError when refresh token expired', async () => {
    sendMock.mockResolvedValueOnce({ AuthenticationResult: { AccessToken: 'aws-access', IdToken: 'aws-id' } });
    sendMock.mockResolvedValueOnce({ UserAttributes: [ { Name: 'sub', Value: 'uid' }, { Name: 'email', Value: 'e@example.com' }, { Name: 'preferred_username', Value: 'handle' } ] });
    const { svc } = createService();
    const { tokens } = await svc.signIn({ email: 'e@example.com', password: 'pw' }, { userAgent: 'ua', ipAddress: '1.1.1.1' });
    jwtState.forceExpire = true;
    await expect(svc.refreshAccessToken(tokens.refreshToken, { userAgent: 'ua', ipAddress: '1.1.1.1' })).rejects.toThrow('Refresh token expired');
    jwtState.forceExpire = false;
  });

  test('validateAccessToken rejects refresh token used as access token', async () => {
    sendMock.mockResolvedValueOnce({ AuthenticationResult: { AccessToken: 'aws-access', IdToken: 'aws-id' } });
    sendMock.mockResolvedValueOnce({ UserAttributes: [ { Name: 'sub', Value: 'uid' }, { Name: 'email', Value: 'e@example.com' }, { Name: 'preferred_username', Value: 'handle' } ] });
    const { svc } = createService();
    const { tokens } = await svc.signIn({ email: 'e@example.com', password: 'pw' }, { userAgent: 'ua', ipAddress: '1.1.1.1' });
    // refresh token begins with refresh| pattern; validate should reject with Invalid access token
    await expect(svc.validateAccessToken(tokens.refreshToken)).rejects.toThrow('Invalid access token');
  });
});
