import { SMSNotificationService } from '../../../../src/infrastructure/messaging/sms-notification-service';
import { SNS } from '@aws-sdk/client-sns';

class FakeCache { store = new Map<string, any>(); async get<T>(k:string){return this.store.get(k);} async set(k:string,v:any){this.store.set(k,v);} }
class FakeSNS { sent: any[]=[]; async send(cmd:any){ this.sent.push(cmd); return { MessageId:'m1'}; } }

describe('SMSNotificationService', () => {
  let svc: SMSNotificationService; let cache: FakeCache; let sns: FakeSNS;
  beforeEach(()=>{ cache=new FakeCache(); sns=new FakeSNS(); svc=new SMSNotificationService(sns as unknown as SNS, cache as any); });

  it('formats plain 10-digit US number and sends', async () => {
    await svc.send({ phoneNumber: '555-123-4567', message: 'Hi' });
    expect(sns.sent.length).toBe(1);
    const phone = sns.sent[0].input.PhoneNumber; // PublishCommand stores input
    expect(phone).toBe('+15551234567');
  });

  it('enforces rate limit (3 per day)', async () => {
    const uid='u1';
    await svc.send({ phoneNumber: '+15550000001', message:'1', userId:uid});
    await svc.send({ phoneNumber: '+15550000001', message:'2', userId:uid});
    await svc.send({ phoneNumber: '+15550000001', message:'3', userId:uid});
    await expect(svc.send({ phoneNumber: '+15550000001', message:'4', userId:uid})).rejects.toThrow(/rate limit/i);
  });

  it('sends verification code via helper', async () => {
    await svc.sendVerificationCode('+15550000002','123456');
    expect(sns.sent.length).toBe(1);
    expect(sns.sent[0].input.Message).toMatch(/123456/);
  });

  it('sends security alert via helper', async () => {
    await svc.sendSecurityAlert('+15550000003','Login from new device');
    expect(sns.sent[0].input.Message).toMatch(/Security Alert/);
  });

  it('throws and propagates provider error', async () => {
    jest.spyOn(sns,'send').mockRejectedValueOnce(new Error('sns down'));
    await expect(svc.send({ phoneNumber: '+15550000005', message:'X'})).rejects.toThrow('sns down');
  });
});
