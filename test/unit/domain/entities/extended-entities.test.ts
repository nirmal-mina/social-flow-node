/**
 * Extended Domain Entities Tests
 * Tests for Session, Notification, Video, Livestream entities
 */

import { SessionFactory, NotificationFactory, VideoFactory, LivestreamFactory, PaymentFactory } from '../../../../src/domain/entities/extended.js';
import { Identifier, Email, Money, VideoStatus, NotificationType } from '../../../../src/domain/value-objects/index.js';

describe('Extended Entities', () => {
  describe('SessionFactory', () => {
    it('should create a new session', () => {
      const session = SessionFactory.create({
        userId: Identifier.generate('user'),
        deviceId: 'device_123',
        ipAddress: '192.168.1.1',
        userAgent: 'Mozilla/5.0',
      });

      expect(session.id).toBeDefined();
      expect(session.userId).toBeDefined();
      expect(session.deviceId).toBe('device_123');
      expect(session.ipAddress).toBe('192.168.1.1');
      expect(session.isActive).toBe(true);
      expect(session.createdAt).toBeInstanceOf(Date);
    });

    it('should reconstruct session from data', () => {
      const now = new Date();
      const sessionData = {
        id: Identifier.generate('session'),
        userId: Identifier.generate('user'),
        deviceId: 'device_123',
        ipAddress: '192.168.1.1',
        userAgent: 'Mozilla/5.0',
        isActive: false,
        lastActivityAt: now,
        expiresAt: new Date(now.getTime() + 3600000),
        createdAt: now,
      };

      const session = SessionFactory.reconstruct(sessionData);

      expect(session.id.toString()).toBe(sessionData.id.toString());
      expect(session.userId.toString()).toBe(sessionData.userId.toString());
      expect(session.deviceId).toBe('device_123');
      expect(session.isActive).toBe(false);
    });

    it('should update last activity time', () => {
      const session = SessionFactory.create({
        userId: Identifier.generate('user'),
        deviceId: 'device_123',
        ipAddress: '192.168.1.1',
        userAgent: 'Mozilla/5.0',
      });

      const beforeUpdate = session.lastActivityAt;
      setTimeout(() => {
        session.updateActivity();
        expect(session.lastActivityAt.getTime()).toBeGreaterThanOrEqual(beforeUpdate.getTime());
      }, 10);
    });

    it('should deactivate session', () => {
      const session = SessionFactory.create({
        userId: Identifier.generate('user'),
        deviceId: 'device_123',
        ipAddress: '192.168.1.1',
        userAgent: 'Mozilla/5.0',
      });

      expect(session.isActive).toBe(true);
      session.deactivate();
      expect(session.isActive).toBe(false);
    });
  });

  describe('NotificationFactory', () => {
    it('should create a notification', () => {
      const notification = NotificationFactory.create({
        recipientId: Identifier.generate('user'),
        type: NotificationType.LIKE,
        title: 'New like',
        body: 'Someone liked your post',
        data: { postId: 'post_123' },
      });

      expect(notification.id).toBeDefined();
      expect(notification.recipientId).toBeDefined();
      expect(notification.type).toBe(NotificationType.LIKE);
      expect(notification.title).toBe('New like');
      expect(notification.isRead).toBe(false);
      expect(notification.createdAt).toBeInstanceOf(Date);
    });

    it('should mark notification as read', () => {
      const notification = NotificationFactory.create({
        recipientId: Identifier.generate('user'),
        type: NotificationType.COMMENT,
        title: 'New comment',
        body: 'Someone commented on your post',
      });

      expect(notification.isRead).toBe(false);
      notification.markAsRead();
      expect(notification.isRead).toBe(true);
      expect(notification.readAt).toBeInstanceOf(Date);
    });

    it('should support different notification types', () => {
      const types = [
        NotificationType.LIKE,
        NotificationType.COMMENT,
        NotificationType.FOLLOW,
        NotificationType.MENTION,
      ];

      types.forEach(type => {
        const notification = NotificationFactory.create({
          recipientId: Identifier.generate('user'),
          type,
          title: `Test ${type}`,
          body: 'Test body',
        });

        expect(notification.type).toBe(type);
      });
    });
  });

  describe('VideoFactory', () => {
    it('should create a video', () => {
      const video = VideoFactory.create({
        authorId: Identifier.generate('user'),
        title: 'My Video',
        description: 'Video description',
        s3Key: 's3://bucket/video.mp4',
        duration: 120,
      });

      expect(video.id).toBeDefined();
      expect(video.authorId).toBeDefined();
      expect(video.title).toBe('My Video');
      expect(video.duration).toBe(120);
      expect(video.status).toBe(VideoStatus.PROCESSING);
      expect(video.viewCount).toBe(0);
      expect(video.likeCount).toBe(0);
    });

    it('should update video status', () => {
      const video = VideoFactory.create({
        authorId: Identifier.generate('user'),
        title: 'My Video',
        s3Key: 's3://bucket/video.mp4',
        duration: 60,
      });

      expect(video.status).toBe(VideoStatus.PROCESSING);
      
      video.updateStatus(VideoStatus.READY);
      expect(video.status).toBe(VideoStatus.READY);

      video.updateStatus(VideoStatus.FAILED);
      expect(video.status).toBe(VideoStatus.FAILED);
    });

    it('should increment view count', () => {
      const video = VideoFactory.create({
        authorId: Identifier.generate('user'),
        title: 'My Video',
        s3Key: 's3://bucket/video.mp4',
        duration: 60,
      });

      expect(video.viewCount).toBe(0);
      video.incrementViewCount();
      expect(video.viewCount).toBe(1);
      video.incrementViewCount();
      expect(video.viewCount).toBe(2);
    });

    it('should add transcoded version', () => {
      const video = VideoFactory.create({
        authorId: Identifier.generate('user'),
        title: 'My Video',
        s3Key: 's3://bucket/video.mp4',
        duration: 60,
      });

      video.addTranscodedVersion({
        resolution: '1080p',
        url: 'https://cdn.example.com/video-1080p.mp4',
        size: 50000000,
      });

      expect(video.transcodedVersions).toHaveLength(1);
      expect(video.transcodedVersions[0].resolution).toBe('1080p');
    });
  });

  describe('LivestreamFactory', () => {
    it('should create a livestream', () => {
      const livestream = LivestreamFactory.create({
        streamerId: Identifier.generate('user'),
        title: 'My Stream',
        description: 'Stream description',
      });

      expect(livestream.id).toBeDefined();
      expect(livestream.streamerId).toBeDefined();
      expect(livestream.title).toBe('My Stream');
      expect(livestream.isLive).toBe(false);
      expect(livestream.viewerCount).toBe(0);
    });

    it('should start livestream', () => {
      const livestream = LivestreamFactory.create({
        streamerId: Identifier.generate('user'),
        title: 'My Stream',
      });

      livestream.start('stream-key-123', 'rtmp://ingest.example.com/stream');

      expect(livestream.isLive).toBe(true);
      expect(livestream.streamKey).toBe('stream-key-123');
      expect(livestream.ingestEndpoint).toBe('rtmp://ingest.example.com/stream');
      expect(livestream.startedAt).toBeInstanceOf(Date);
    });

    it('should stop livestream', () => {
      const livestream = LivestreamFactory.create({
        streamerId: Identifier.generate('user'),
        title: 'My Stream',
      });

      livestream.start('stream-key-123', 'rtmp://ingest.example.com/stream');
      expect(livestream.isLive).toBe(true);

      livestream.stop();
      expect(livestream.isLive).toBe(false);
      expect(livestream.endedAt).toBeInstanceOf(Date);
    });

    it('should update viewer count', () => {
      const livestream = LivestreamFactory.create({
        streamerId: Identifier.generate('user'),
        title: 'My Stream',
      });

      expect(livestream.viewerCount).toBe(0);
      livestream.updateViewerCount(100);
      expect(livestream.viewerCount).toBe(100);
      livestream.updateViewerCount(50);
      expect(livestream.viewerCount).toBe(50);
    });

    it('should calculate duration after ending', () => {
      const livestream = LivestreamFactory.create({
        streamerId: Identifier.generate('user'),
        title: 'My Stream',
      });

      livestream.start('key', 'rtmp://endpoint');
      const startTime = livestream.startedAt!.getTime();
      
      setTimeout(() => {
        livestream.stop();
        const duration = livestream.duration;
        expect(duration).toBeGreaterThan(0);
      }, 100);
    });
  });

  describe('PaymentFactory', () => {
    it('should create a payment', () => {
      const payment = PaymentFactory.create({
        userId: Identifier.generate('user'),
        amount: Money.fromCents(1000, 'USD'),
        currency: 'USD',
        description: 'Subscription payment',
      });

      expect(payment.id).toBeDefined();
      expect(payment.userId).toBeDefined();
      expect(payment.amount.amount).toBe(10);
      expect(payment.currency).toBe('USD');
      expect(payment.status).toBe('pending');
    });

    it('should complete payment', () => {
      const payment = PaymentFactory.create({
        userId: Identifier.generate('user'),
        amount: Money.fromCents(1000, 'USD'),
        currency: 'USD',
        description: 'Test payment',
      });

      payment.complete('txn_123');

      expect(payment.status).toBe('completed');
      expect(payment.transactionId).toBe('txn_123');
      expect(payment.completedAt).toBeInstanceOf(Date);
    });

    it('should fail payment', () => {
      const payment = PaymentFactory.create({
        userId: Identifier.generate('user'),
        amount: Money.fromCents(1000, 'USD'),
        currency: 'USD',
        description: 'Test payment',
      });

      payment.fail('Insufficient funds');

      expect(payment.status).toBe('failed');
      expect(payment.failureReason).toBe('Insufficient funds');
    });

    it('should refund payment', () => {
      const payment = PaymentFactory.create({
        userId: Identifier.generate('user'),
        amount: Money.fromCents(1000, 'USD'),
        currency: 'USD',
        description: 'Test payment',
      });

      payment.complete('txn_123');
      payment.refund(Money.fromCents(1000, 'USD'), 'refund_123');

      expect(payment.status).toBe('refunded');
      expect(payment.refundAmount?.amount).toBe(10);
      expect(payment.refundTransactionId).toBe('refund_123');
    });
  });

  describe('Entity Relationships', () => {
    it('should maintain referential integrity', () => {
      const userId = Identifier.generate('user');
      
      const session = SessionFactory.create({
        userId,
        deviceId: 'device_123',
        ipAddress: '192.168.1.1',
        userAgent: 'Mozilla/5.0',
      });

      const notification = NotificationFactory.create({
        recipientId: userId,
        type: NotificationType.SYSTEM,
        title: 'Welcome',
        body: 'Welcome to the platform',
      });

      expect(session.userId.toString()).toBe(userId.toString());
      expect(notification.recipientId.toString()).toBe(userId.toString());
    });

    it('should handle entity lifecycle', () => {
      const video = VideoFactory.create({
        authorId: Identifier.generate('user'),
        title: 'Lifecycle Test',
        s3Key: 's3://bucket/video.mp4',
        duration: 60,
      });

      // Processing -> Ready -> Deleted
      expect(video.status).toBe(VideoStatus.PROCESSING);
      video.updateStatus(VideoStatus.READY);
      expect(video.status).toBe(VideoStatus.READY);
      video.updateStatus(VideoStatus.DELETED);
      expect(video.status).toBe(VideoStatus.DELETED);
    });
  });
});
