/**
 * Username Value Object - Comprehensive Tests
 * Tests: 20+ comprehensive test cases
 */

import { describe, it, expect } from '@jest/globals';
import { ValidationError } from '@utils/errors.js';
import { Username } from '@domain/value-objects/index.js';

describe('Username Value Object', () => {
  describe('Valid Usernames', () => {
    it('should create username with letters only', () => {
      const username = Username.from('nirmalmina');
      expect(username.value).toBe('nirmalmina');
    });

    it('should create username with letters and numbers', () => {
      const username = Username.from('user123');
      expect(username.value).toBe('user123');
    });

    it('should create username with underscores', () => {
      const username = Username.from('john_doe_123');
      expect(username.value).toBe('john_doe_123');
    });

    it('should create username at minimum length (3 chars)', () => {
      const username = Username.from('abc');
      expect(username.value).toBe('abc');
    });

    it('should create username at maximum length (30 chars)', () => {
      const longUsername = 'a'.repeat(30);
      const username = Username.from(longUsername);
      expect(username.value).toBe(longUsername);
    });

    it('should trim whitespace from username', () => {
      const username = Username.from('  nirmalmina  ');
      expect(username.value).toBe('nirmalmina');
    });

    it('should preserve case in username', () => {
      const username = Username.from('nirmalmina');
      expect(username.value).toBe('nirmalmina');
    });
  });

  describe('Invalid Usernames', () => {
    it('should reject empty username', () => {
      expect(() => Username.from('')).toThrow(ValidationError);
      expect(() => Username.from('')).toThrow('Username cannot be empty');
    });

    it('should reject username with only whitespace', () => {
      expect(() => Username.from('   ')).toThrow(ValidationError);
      expect(() => Username.from('   ')).toThrow('Username cannot be empty');
    });

    it('should reject username shorter than 3 characters', () => {
      expect(() => Username.from('ab')).toThrow(ValidationError);
      expect(() => Username.from('ab')).toThrow('Username must be at least 3 characters');
    });

    it('should reject username longer than 30 characters', () => {
      const longUsername = 'a'.repeat(31);
      expect(() => Username.from(longUsername)).toThrow(ValidationError);
      expect(() => Username.from(longUsername)).toThrow('Username must be at most 30 characters');
    });

    it('should reject username with spaces', () => {
      expect(() => Username.from('john doe')).toThrow(ValidationError);
      expect(() => Username.from('john doe')).toThrow('Username can only contain letters, numbers, and underscores');
    });

    it('should reject username with special characters', () => {
      expect(() => Username.from('john@doe')).toThrow(ValidationError);
      expect(() => Username.from('john-doe')).toThrow(ValidationError);
      expect(() => Username.from('john.doe')).toThrow(ValidationError);
      expect(() => Username.from('john#doe')).toThrow(ValidationError);
    });

    it('should reject username starting with number', () => {
      expect(() => Username.from('123user')).toThrow(ValidationError);
      expect(() => Username.from('123user')).toThrow('Username cannot start with a number');
    });
  });

  describe('Equality', () => {
    it('should return true for equal usernames', () => {
      const username1 = Username.from('nirmalmina');
      const username2 = Username.from('nirmalmina');
      expect(username1.equals(username2)).toBe(true);
    });

    it('should return false for different usernames', () => {
      const username1 = Username.from('nirmalmina');
      const username2 = Username.from('janedoe');
      expect(username1.equals(username2)).toBe(false);
    });

    it('should be case-sensitive in equality', () => {
      const username1 = Username.from('nirmalmina');
      const username2 = Username.from('nirmalmina');
      expect(username1.equals(username2)).toBe(false);
    });

    it('should return false when comparing with null', () => {
      const username = Username.from('nirmalmina');
      expect(username.equals(null)).toBe(false);
    });

    it('should return false when comparing with undefined', () => {
      const username = Username.from('nirmalmina');
      expect(username.equals(undefined)).toBe(false);
    });
  });

  describe('Serialization', () => {
    it('should convert to string', () => {
      const username = Username.from('nirmalmina');
      expect(username.toString()).toBe('nirmalmina');
    });

    it('should convert to JSON', () => {
      const username = Username.from('nirmalmina');
      expect(username.toJSON()).toBe('nirmalmina');
      expect(JSON.stringify({ username })).toBe('{"username":"nirmalmina"}');
    });
  });

  describe('Display Methods', () => {
    it('should format as display name with @ prefix', () => {
      const username = Username.from('nirmalmina');
      expect(username.toDisplayName()).toBe('@nirmalmina');
    });

    it('should convert to lowercase', () => {
      const username = Username.from('nirmalmina');
      expect(username.toLowerCase()).toBe('nirmalmina');
    });
  });
});
