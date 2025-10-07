/**
 * Email Notification Service
 * Sends emails via AWS SES
 */

import { SES, SendEmailCommand } from '@aws-sdk/client-ses';
import { logger } from '@observability/logger.js';

export interface EmailRequest {
  to: string[];
  subject: string;
  htmlBody: string;
  textBody: string;
  replyTo?: string;
  cc?: string[];
  bcc?: string[];
}

export interface EmailTemplate {
  name: string;
  subject: string;
  htmlBody: string;
  textBody: string;
}

/**
 * Email Notification Service
 * AWS SES integration
 */
export class EmailNotificationService {
  private readonly fromEmail: string;
  private readonly templates: Map<string, EmailTemplate>;

  constructor(private readonly ses: SES) {
    this.fromEmail = process.env.SES_FROM_EMAIL || 'notifications@socialflow.com';
    this.templates = new Map();
    this.initializeTemplates();
  }

  /**
   * Send email
   */
  async send(request: EmailRequest): Promise<void> {
    const { to, subject, htmlBody, textBody, replyTo, cc, bcc } = request;

    logger.info({ to, subject }, 'Sending email');

    try {
      const command = new SendEmailCommand({
        Source: this.fromEmail,
        Destination: {
          ToAddresses: to,
          CcAddresses: cc,
          BccAddresses: bcc,
        },
        Message: {
          Subject: {
            Data: subject,
            Charset: 'UTF-8',
          },
          Body: {
            Html: {
              Data: htmlBody,
              Charset: 'UTF-8',
            },
            Text: {
              Data: textBody,
              Charset: 'UTF-8',
            },
          },
        },
        ReplyToAddresses: replyTo ? [replyTo] : undefined,
      });

      await this.ses.send(command);

      logger.info({ to, subject }, 'Email sent successfully');
    } catch (error) {
      logger.error({ error, to, subject }, 'Failed to send email');
      throw error;
    }
  }

  /**
   * Send templated email
   */
  async sendTemplated(
    templateName: string,
    to: string[],
    variables: Record<string, string>
  ): Promise<void> {
    const template = this.templates.get(templateName);

    if (!template) {
      throw new Error(`Template not found: ${templateName}`);
    }

    const subject = this.renderTemplate(template.subject, variables);
    const htmlBody = this.renderTemplate(template.htmlBody, variables);
    const textBody = this.renderTemplate(template.textBody, variables);

    await this.send({
      to,
      subject,
      htmlBody,
      textBody,
    });
  }

  /**
   * Render template with variables
   */
  private renderTemplate(template: string, variables: Record<string, string>): string {
    let rendered = template;

    for (const [key, value] of Object.entries(variables)) {
      const placeholder = new RegExp(`{{\\s*${key}\\s*}}`, 'g');
      rendered = rendered.replace(placeholder, value);
    }

    return rendered;
  }

  /**
   * Initialize email templates
   */
  private initializeTemplates(): void {
    // Post Mention Template
    this.templates.set('post.mentioned', {
      name: 'post.mentioned',
      subject: '{{actorName}} mentioned you in a post',
      htmlBody: `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background: #1DA1F2; color: white; padding: 20px; text-align: center; }
            .content { padding: 20px; background: #f5f5f5; }
            .button { display: inline-block; padding: 10px 20px; background: #1DA1F2; color: white; text-decoration: none; border-radius: 5px; margin-top: 20px; }
            .footer { text-align: center; padding: 20px; color: #666; font-size: 12px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>You were mentioned!</h1>
            </div>
            <div class="content">
              <p>Hi {{userName}},</p>
              <p><strong>{{actorName}}</strong> (@{{actorHandle}}) mentioned you in a post:</p>
              <blockquote style="border-left: 3px solid #1DA1F2; padding-left: 15px; margin: 20px 0;">
                {{postContent}}
              </blockquote>
              <a href="{{postUrl}}" class="button">View Post</a>
            </div>
            <div class="footer">
              <p>You're receiving this email because you have notifications enabled.</p>
              <p><a href="{{preferencesUrl}}">Manage preferences</a> | <a href="{{unsubscribeUrl}}">Unsubscribe</a></p>
            </div>
          </div>
        </body>
        </html>
      `,
      textBody: `
Hi {{userName}},

{{actorName}} (@{{actorHandle}}) mentioned you in a post:

{{postContent}}

View the post: {{postUrl}}

---
You're receiving this email because you have notifications enabled.
Manage preferences: {{preferencesUrl}}
Unsubscribe: {{unsubscribeUrl}}
      `,
    });

    // New Follower Template
    this.templates.set('follow.created', {
      name: 'follow.created',
      subject: '{{actorName}} started following you',
      htmlBody: `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background: #1DA1F2; color: white; padding: 20px; text-align: center; }
            .content { padding: 20px; background: #f5f5f5; }
            .profile { display: flex; align-items: center; padding: 15px; background: white; border-radius: 5px; margin: 20px 0; }
            .avatar { width: 60px; height: 60px; border-radius: 50%; margin-right: 15px; }
            .button { display: inline-block; padding: 10px 20px; background: #1DA1F2; color: white; text-decoration: none; border-radius: 5px; margin-top: 20px; }
            .footer { text-align: center; padding: 20px; color: #666; font-size: 12px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>New Follower!</h1>
            </div>
            <div class="content">
              <p>Hi {{userName}},</p>
              <p><strong>{{actorName}}</strong> (@{{actorHandle}}) started following you.</p>
              <div class="profile">
                <img src="{{actorAvatar}}" alt="{{actorName}}" class="avatar">
                <div>
                  <strong>{{actorName}}</strong> @{{actorHandle}}<br>
                  {{actorBio}}
                </div>
              </div>
              <a href="{{profileUrl}}" class="button">View Profile</a>
            </div>
            <div class="footer">
              <p>You're receiving this email because you have notifications enabled.</p>
              <p><a href="{{preferencesUrl}}">Manage preferences</a> | <a href="{{unsubscribeUrl}}">Unsubscribe</a></p>
            </div>
          </div>
        </body>
        </html>
      `,
      textBody: `
Hi {{userName}},

{{actorName}} (@{{actorHandle}}) started following you.

{{actorBio}}

View their profile: {{profileUrl}}

---
You're receiving this email because you have notifications enabled.
Manage preferences: {{preferencesUrl}}
Unsubscribe: {{unsubscribeUrl}}
      `,
    });

    // Livestream Started Template
    this.templates.set('livestream.started', {
      name: 'livestream.started',
      subject: '{{actorName}} is live now!',
      htmlBody: `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background: #FF0000; color: white; padding: 20px; text-align: center; }
            .content { padding: 20px; background: #f5f5f5; }
            .live-badge { display: inline-block; padding: 5px 10px; background: #FF0000; color: white; border-radius: 3px; font-weight: bold; }
            .thumbnail { width: 100%; max-width: 560px; height: auto; border-radius: 5px; margin: 20px 0; }
            .button { display: inline-block; padding: 10px 20px; background: #FF0000; color: white; text-decoration: none; border-radius: 5px; margin-top: 20px; }
            .footer { text-align: center; padding: 20px; color: #666; font-size: 12px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <span class="live-badge">🔴 LIVE</span>
              <h1>{{actorName}} is streaming!</h1>
            </div>
            <div class="content">
              <p>Hi {{userName}},</p>
              <p><strong>{{actorName}}</strong> (@{{actorHandle}}) just started a livestream:</p>
              <h2>{{streamTitle}}</h2>
              <img src="{{thumbnailUrl}}" alt="Stream thumbnail" class="thumbnail">
              <a href="{{streamUrl}}" class="button">Watch Now</a>
            </div>
            <div class="footer">
              <p>You're receiving this email because you follow {{actorName}}.</p>
              <p><a href="{{preferencesUrl}}">Manage preferences</a> | <a href="{{unsubscribeUrl}}">Unsubscribe</a></p>
            </div>
          </div>
        </body>
        </html>
      `,
      textBody: `
Hi {{userName}},

🔴 LIVE: {{actorName}} (@{{actorHandle}}) just started a livestream!

{{streamTitle}}

Watch now: {{streamUrl}}

---
You're receiving this email because you follow {{actorName}}.
Manage preferences: {{preferencesUrl}}
Unsubscribe: {{unsubscribeUrl}}
      `,
    });

    // Comment Created Template
    this.templates.set('comment.created', {
      name: 'comment.created',
      subject: '{{actorName}} commented on your post',
      htmlBody: `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background: #1DA1F2; color: white; padding: 20px; text-align: center; }
            .content { padding: 20px; background: #f5f5f5; }
            .comment { background: white; padding: 15px; border-radius: 5px; margin: 20px 0; border-left: 3px solid #1DA1F2; }
            .button { display: inline-block; padding: 10px 20px; background: #1DA1F2; color: white; text-decoration: none; border-radius: 5px; margin-top: 20px; }
            .footer { text-align: center; padding: 20px; color: #666; font-size: 12px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>New Comment</h1>
            </div>
            <div class="content">
              <p>Hi {{userName}},</p>
              <p><strong>{{actorName}}</strong> (@{{actorHandle}}) commented on your post:</p>
              <div class="comment">
                {{commentContent}}
              </div>
              <a href="{{postUrl}}" class="button">View Comment</a>
            </div>
            <div class="footer">
              <p>You're receiving this email because you have notifications enabled.</p>
              <p><a href="{{preferencesUrl}}">Manage preferences</a> | <a href="{{unsubscribeUrl}}">Unsubscribe</a></p>
            </div>
          </div>
        </body>
        </html>
      `,
      textBody: `
Hi {{userName}},

{{actorName}} (@{{actorHandle}}) commented on your post:

{{commentContent}}

View the comment: {{postUrl}}

---
You're receiving this email because you have notifications enabled.
Manage preferences: {{preferencesUrl}}
Unsubscribe: {{unsubscribeUrl}}
      `,
    });
  }

  /**
   * Register new template
   */
  registerTemplate(template: EmailTemplate): void {
    this.templates.set(template.name, template);
    logger.info({ templateName: template.name }, 'Email template registered');
  }

  /**
   * Get template
   */
  getTemplate(name: string): EmailTemplate | undefined {
    return this.templates.get(name);
  }

  /**
   * List all templates
   */
  listTemplates(): string[] {
    return Array.from(this.templates.keys());
  }
}
