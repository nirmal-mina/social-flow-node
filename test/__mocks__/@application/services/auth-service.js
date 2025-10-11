// Jest manual mock for heavy AuthService
export class AuthService {
  constructor(_sessionRepo){ this._users=new Map(); }
  async signUp({ email, password, handle, displayName }) {
    if(this._users.has(email)) throw new Error('duplicate');
    if(!/^[^@]+@[^@]+\.[^@]+$/.test(email)) throw new Error('invalid email');
    if(password.length < 8) throw new Error('password');
    const userId = 'mockuser_' + Math.random().toString(36).slice(2);
    this._users.set(email,{ userId, email, handle, displayName, password });
    return { userId, confirmationRequired: true };
  }
  async signIn({ email, password }) {
    const u = this._users.get(email); if(!u || u.password !== password) throw new Error('invalid');
    return { tokens:{ accessToken:'a', refreshToken:'r' }, session:{ id:'s_'+Math.random().toString(36).slice(2), userId: u.userId, userAgent:'', deviceId:'', ipAddress:'', isActive:true, lastActivityAt:new Date(), expiresAt:new Date(Date.now()+3600000), createdAt:new Date(), updateActivity(){}, deactivate(){} } };
  }
}
export default AuthService;
