/**
 * Unit Tests: User Entity
 * Comprehensive tests for User domain entity
 */

import { describe, it, expect, beforeEach } from '@jest/globals';
import { User, UserId } from '@domain/entities/extended.js';
import { Email } from '@domain/value-objects/index.js';
import { ValidationError } from '@utils/errors.js';

describe('User Entity', () => {
  describe('creation', () => {
    it('should create user with valid data', () => {
      const user = User.create({
        email: Email.from('test@example.com'),
        username: 'testuser',
        handle: '@testuser',
        displayName: 'Test User',
      });

      expect(user.id).toBeDefined();
      expect(user.email.value).toBe('test@example.com');
      expect(user.username).toBe('testuser');
      expect(user.handle).toBe('@testuser');
      expect(user.displayName).toBe('Test User');
    });

    it('should generate unique IDs for different users', () => {
      const user1 = User.create({
        email: Email.from('user1@example.com'),
        username: 'user1',
        handle: '@user1',
      });

      const user2 = User.create({
        email: Email.from('user2@example.com'),
        username: 'user2',
        handle: '@user2',
      });

      expect(user1.id.value).not.toBe(user2.id.value);
    });

    it('should set timestamps on creation', () => {
      const before = new Date();
      const user = User.create({
        email: Email.from('test@example.com'),
        username: 'testuser',
        handle: '@testuser',
      });
      const after = new Date();

      expect(user.createdAt.getTime()).toBeGreaterThanOrEqual(before.getTime());
      expect(user.createdAt.getTime()).toBeLessThanOrEqual(after.getTime());
      expect(user.updatedAt).toEqual(user.createdAt);
    });

    it('should initialize with default values', () => {
      const user = User.create({
        email: Email.from('test@example.com'),
        username: 'testuser',
        handle: '@testuser',
      });

      expect(user.bio).toBeUndefined();
      expect(user.avatarUrl).toBeUndefined();
      expect(user.isVerified).toBe(false);
      expect(user.isPrivate).toBe(false);
      expect(user.followerCount).toBe(0);
      expect(user.followingCount).toBe(0);
    });
  });

  describe('validation', () => {
    it('should reject empty username', () => {
      expect(() =>
        User.create({
          email: Email.from('test@example.com'),
          username: '',
          handle: '@test',
        })
      ).toThrow(ValidationError);
    });

    it('should reject username with spaces', () => {
      expect(() =>
        User.create({
          email: Email.from('test@example.com'),
          username: 'test user',
          handle: '@test',
        })
      ).toThrow(ValidationError);
    });

    it('should reject username with special characters', () => {
      expect(() =>
        User.create({
          email: Email.from('test@example.com'),
          username: 'test@user',
          handle: '@test',
        })
      ).toThrow(ValidationError);
    });

    it('should reject username longer than 30 characters', () => {
      expect(() =>
        User.create({
          email: Email.from('test@example.com'),
          username: 'a'.repeat(31),
          handle: '@test',
        })
      ).toThrow(ValidationError);
    });

    it('should reject username shorter than 3 characters', () => {
      expect(() =>
        User.create({
          email: Email.from('test@example.com'),
          username: 'ab',
          handle: '@test',
        })
      ).toThrow(ValidationError);
    });
  });

  describe('profile updates', () => {
    let user: User;

    beforeEach(() => {
      user = User.create({
        email: Email.from('test@example.com'),
        username: 'testuser',
        handle: '@testuser',
      });
    });

    it('should update display name', () => {
      const originalUpdatedAt = user.updatedAt;
      
      user.updateProfile({ displayName: 'New Name' });

      expect(user.displayName).toBe('New Name');
      expect(user.updatedAt.getTime()).toBeGreaterThan(originalUpdatedAt.getTime());
    });

    it('should update bio', () => {
      user.updateProfile({ bio: 'This is my new bio' });
      expect(user.bio).toBe('This is my new bio');
    });

    it('should update avatar URL', () => {
      user.updateProfile({ avatarUrl: 'https://example.com/avatar.jpg' });
      expect(user.avatarUrl).toBe('https://example.com/avatar.jpg');
    });

    it('should reject bio longer than 160 characters', () => {
      expect(() =>
        user.updateProfile({ bio: 'a'.repeat(161) })
      ).toThrow(ValidationError);
    });

    it('should update multiple fields at once', () => {
      user.updateProfile({
        displayName: 'New Name',
        bio: 'New Bio',
        avatarUrl: 'https://example.com/avatar.jpg',
      });

      expect(user.displayName).toBe('New Name');
      expect(user.bio).toBe('New Bio');
      expect(user.avatarUrl).toBe('https://example.com/avatar.jpg');
    });
  });

  describe('verification', () => {
    it('should mark user as verified', () => {
      const user = User.create({
        email: Email.from('test@example.com'),
        username: 'testuser',
        handle: '@testuser',
      });

      expect(user.isVerified).toBe(false);
      
      user.verify();

      expect(user.isVerified).toBe(true);
    });

    it('should not throw if already verified', () => {
      const user = User.create({
        email: Email.from('test@example.com'),
        username: 'testuser',
        handle: '@testuser',
      });

      user.verify();
      expect(() => user.verify()).not.toThrow();
    });
  });

  describe('privacy settings', () => {
    it('should toggle privacy status', () => {
      const user = User.create({
        email: Email.from('test@example.com'),
        username: 'testuser',
        handle: '@testuser',
      });

      expect(user.isPrivate).toBe(false);
      
      user.setPrivate(true);
      expect(user.isPrivate).toBe(true);

      user.setPrivate(false);
      expect(user.isPrivate).toBe(false);
    });
  });

  describe('follower management', () => {
    it('should increment follower count', () => {
      const user = User.create({
        email: Email.from('test@example.com'),
        username: 'testuser',
        handle: '@testuser',
      });

      expect(user.followerCount).toBe(0);
      
      user.incrementFollowers();
      expect(user.followerCount).toBe(1);

      user.incrementFollowers();
      expect(user.followerCount).toBe(2);
    });

    it('should decrement follower count', () => {
      const user = User.create({
        email: Email.from('test@example.com'),
        username: 'testuser',
        handle: '@testuser',
      });

      user.incrementFollowers();
      user.incrementFollowers();
      expect(user.followerCount).toBe(2);

      user.decrementFollowers();
      expect(user.followerCount).toBe(1);
    });

    it('should not decrement below zero', () => {
      const user = User.create({
        email: Email.from('test@example.com'),
        username: 'testuser',
        handle: '@testuser',
      });

      user.decrementFollowers();
      expect(user.followerCount).toBe(0);
    });

    it('should manage following count', () => {
      const user = User.create({
        email: Email.from('test@example.com'),
        username: 'testuser',
        handle: '@testuser',
      });

      user.incrementFollowing();
      user.incrementFollowing();
      expect(user.followingCount).toBe(2);

      user.decrementFollowing();
      expect(user.followingCount).toBe(1);
    });
  });

  describe('equality and comparison', () => {
    it('should treat users with same ID as equal', () => {
      const user1 = User.create({
        email: Email.from('test@example.com'),
        username: 'testuser',
        handle: '@testuser',
      });

      const user2 = User.reconstruct({
        id: user1.id,
        email: user1.email,
        username: user1.username,
        handle: user1.handle,
        createdAt: user1.createdAt,
        updatedAt: user1.updatedAt,
      });

      expect(user1.equals(user2)).toBe(true);
    });

    it('should treat users with different IDs as not equal', () => {
      const user1 = User.create({
        email: Email.from('user1@example.com'),
        username: 'user1',
        handle: '@user1',
      });

      const user2 = User.create({
        email: Email.from('user2@example.com'),
        username: 'user2',
        handle: '@user2',
      });

      expect(user1.equals(user2)).toBe(false);
    });
  });

  describe('serialization', () => {
    it('should serialize to plain object', () => {
      const user = User.create({
        email: Email.from('test@example.com'),
        username: 'testuser',
        handle: '@testuser',
        displayName: 'Test User',
      });

      const serialized = user.toObject();

      expect(serialized.id).toBeDefined();
      expect(serialized.email).toBe('test@example.com');
      expect(serialized.username).toBe('testuser');
      expect(serialized.handle).toBe('@testuser');
      expect(serialized.displayName).toBe('Test User');
      expect(serialized.createdAt).toBeInstanceOf(Date);
      expect(serialized.updatedAt).toBeInstanceOf(Date);
    });

    it('should serialize to JSON', () => {
      const user = User.create({
        email: Email.from('test@example.com'),
        username: 'testuser',
        handle: '@testuser',
      });

      const json = JSON.stringify(user);
      expect(json).toContain('testuser');
      expect(json).toContain('test@example.com');
    });
  });
});
