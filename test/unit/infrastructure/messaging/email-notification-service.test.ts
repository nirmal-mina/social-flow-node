import { EmailNotificationService } from '../../../../src/infrastructure/messaging/email-notification-service';
import { logger } from '../../../../src/observability/logger';

class FakeSES {
  public sent: any[] = [];
  async send(command: any) {
    this.sent.push(command);
    if ((command as any).__forceFail) {
      throw new Error('SES failure');
    }
    return { MessageId: 'mid-123' };
  }
}

// Minimal shim for SendEmailCommand shape so tests can inspect
class FakeSendEmailCommand {
  constructor(public input: any) {}
}

// Jest will see the real class; we intercept by monkey patching inside test via prototype replacement if needed.

describe('EmailNotificationService', () => {
  let ses: FakeSES;
  let service: EmailNotificationService;

  beforeEach(() => {
    ses = new FakeSES();
    // Monkey patch: service file imports SendEmailCommand; we can't easily replace import without jest.mock config here.
    // Instead we wrap send() inspection focusing on payload fields we care about.
    service = new EmailNotificationService(ses as any);
    jest.spyOn(logger, 'info').mockImplementation(() => undefined as any);
    jest.spyOn(logger, 'error').mockImplementation(() => undefined as any);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('sends a basic email successfully (logs start and success)', async () => {
    await service.send({
      to: ['user@example.com'],
      subject: 'Hello',
      htmlBody: '<p>Hi</p>',
      textBody: 'Hi',
    });
    expect(logger.info).toHaveBeenCalledWith({ to: ['user@example.com'], subject: 'Hello' }, 'Sending email');
    expect(logger.info).toHaveBeenCalledWith({ to: ['user@example.com'], subject: 'Hello' }, 'Email sent successfully');
    expect(ses.sent.length).toBe(1);
    const payload = ses.sent[0].input || ses.sent[0];
    expect(payload.Source).toContain('@');
    expect(payload.Destination.ToAddresses).toEqual(['user@example.com']);
    expect(payload.Message.Subject.Data).toBe('Hello');
  });

  it('rethrows on SES failure and logs error', async () => {
    // Force failure by pushing a flag the fake checks
    const failing = new Proxy(ses, {
      get(target, prop) {
        if (prop === 'send') {
          return async (cmd: any) => {
            (cmd as any).__forceFail = true; // mark to trigger error
            return FakeSES.prototype.send.call(target, cmd);
          };
        }
        return (target as any)[prop];
      },
    });
    service = new EmailNotificationService(failing as any);
    await expect(service.send({
      to: ['x@y.z'], subject: 'Fail', htmlBody: '<b>x</b>', textBody: 'x'
    })).rejects.toThrow('SES failure');
    expect(logger.error).toHaveBeenCalled();
  });

  it('renders and sends a templated email substituting variables', async () => {
    await service.sendTemplated('post.mentioned', ['user@site.test'], {
      userName: 'Alice',
      actorName: 'Bob',
      actorHandle: 'bob',
      postContent: 'Great post!',
      postUrl: 'https://example.com/p/1',
      preferencesUrl: 'https://example.com/prefs',
      unsubscribeUrl: 'https://example.com/unsub',
    });
    const payload = ses.sent[0].input || ses.sent[0];
    expect(payload.Message.Subject.Data).toContain('Bob');
    expect(payload.Message.Body.Html.Data).toContain('Alice');
    expect(payload.Message.Body.Text.Data).toContain('Great post!');
  });

  it('throws if templated email name not found', async () => {
    await expect(service.sendTemplated('missing.template', ['a@b.c'], {})).rejects.toThrow('Template not found');
  });

  it('renderTemplate replaces multiple occurrences and trims whitespace inside placeholders', () => {
    // @ts-ignore accessing private for test purposes
    const rendered = (service as any).renderTemplate('Hello {{ name }} and {{name}}', { name: 'World' });
    expect(rendered).toBe('Hello World and World');
  });
});
