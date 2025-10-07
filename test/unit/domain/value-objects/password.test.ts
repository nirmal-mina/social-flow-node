/**
 * Password Value Object - Comprehensive Tests
 * Tests: 20+ comprehensive test cases
 */

import { describe, it, expect } from '@jest/globals';
import { ValidationError } from '@utils/errors.js';
import { Password } from '@domain/value-objects/index.js';

describe('Password Value Object', () => {
  describe('Valid Passwords', () => {
    it('should create password with all required character types', async () => {
      const password = await Password.fromPlaintext('Test123!');
      expect(password).toBeInstanceOf(Password);
      expect(password.hashedValue).toBeDefined();
      expect(password.hashedValue).not.toBe('Test123!');
    });

    it('should create password at minimum length with requirements', async () => {
      const password = await Password.fromPlaintext('Test12!@');
      expect(password).toBeInstanceOf(Password);
    });

    it('should create password with multiple special characters', async () => {
      const password = await Password.fromPlaintext('Test123!@#$%');
      expect(password).toBeInstanceOf(Password);
    });

    it('should create long password (64 chars)', async () => {
      const longPassword = 'Test123!' + 'a'.repeat(56);
      const password = await Password.fromPlaintext(longPassword);
      expect(password).toBeInstanceOf(Password);
    });

    it('should hash password (not store plaintext)', async () => {
      const plaintext = 'Test123!';
      const password = await Password.fromPlaintext(plaintext);
      expect(password.hashedValue).not.toBe(plaintext);
      expect(password.hashedValue.length).toBeGreaterThan(50);
    });

    it('should generate different hashes for same password', async () => {
      const plaintext = 'Test123!';
      const password1 = await Password.fromPlaintext(plaintext);
      const password2 = await Password.fromPlaintext(plaintext);
      expect(password1.hashedValue).not.toBe(password2.hashedValue);
    });
  });

  describe('Invalid Passwords', () => {
    it('should reject empty password', async () => {
      await expect(Password.fromPlaintext('')).rejects.toThrow(ValidationError);
      await expect(Password.fromPlaintext('')).rejects.toThrow('Password cannot be empty');
    });

    it('should reject password with only whitespace', async () => {
      await expect(Password.fromPlaintext('   ')).rejects.toThrow(ValidationError);
      await expect(Password.fromPlaintext('   ')).rejects.toThrow('Password cannot be empty');
    });

    it('should reject password shorter than 8 characters', async () => {
      await expect(Password.fromPlaintext('Test1!')).rejects.toThrow(ValidationError);
      await expect(Password.fromPlaintext('Test1!')).rejects.toThrow('Password must be at least 8 characters');
    });

    it('should reject password longer than 128 characters', async () => {
      const longPassword = 'Test123!' + 'a'.repeat(121);
      await expect(Password.fromPlaintext(longPassword)).rejects.toThrow(ValidationError);
      await expect(Password.fromPlaintext(longPassword)).rejects.toThrow('Password must be at most 128 characters');
    });

    it('should reject password without lowercase letter', async () => {
      await expect(Password.fromPlaintext('TEST123!')).rejects.toThrow(ValidationError);
      await expect(Password.fromPlaintext('TEST123!')).rejects.toThrow('Password must contain at least one lowercase letter');
    });

    it('should reject password without uppercase letter', async () => {
      await expect(Password.fromPlaintext('test123!')).rejects.toThrow(ValidationError);
      await expect(Password.fromPlaintext('test123!')).rejects.toThrow('Password must contain at least one uppercase letter');
    });

    it('should reject password without number', async () => {
      await expect(Password.fromPlaintext('TestTest!')).rejects.toThrow(ValidationError);
      await expect(Password.fromPlaintext('TestTest!')).rejects.toThrow('Password must contain at least one number');
    });

    it('should reject password without special character', async () => {
      await expect(Password.fromPlaintext('Test1234')).rejects.toThrow(ValidationError);
      await expect(Password.fromPlaintext('Test1234')).rejects.toThrow('Password must contain at least one special character');
    });
  });

  describe('Password Verification', () => {
    it('should verify correct password', async () => {
      const plaintext = 'Test123!';
      const password = await Password.fromPlaintext(plaintext);
      const isValid = await password.verify(plaintext);
      expect(isValid).toBe(true);
    });

    it('should reject incorrect password', async () => {
      const password = await Password.fromPlaintext('Test123!');
      const isValid = await password.verify('Wrong123!');
      expect(isValid).toBe(false);
    });

    it('should be case-sensitive in verification', async () => {
      const password = await Password.fromPlaintext('Test123!');
      const isValid = await password.verify('test123!');
      expect(isValid).toBe(false);
    });

    it('should reject empty string in verification', async () => {
      const password = await Password.fromPlaintext('Test123!');
      const isValid = await password.verify('');
      expect(isValid).toBe(false);
    });

    it('should reject null in verification', async () => {
      const password = await Password.fromPlaintext('Test123!');
      const isValid = await password.verify(null as unknown as string);
      expect(isValid).toBe(false);
    });
  });

  describe('Hashed Password Creation', () => {
    it('should create password from hashed value', () => {
      const hashedValue = '$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy';
      const password = Password.fromHashed(hashedValue);
      expect(password.hashedValue).toBe(hashedValue);
    });

    it('should reject empty hashed value', () => {
      expect(() => Password.fromHashed('')).toThrow(ValidationError);
      expect(() => Password.fromHashed('')).toThrow('Hashed password cannot be empty');
    });

    it('should reject hashed value with only whitespace', () => {
      expect(() => Password.fromHashed('   ')).toThrow(ValidationError);
    });
  });

  describe('Security & Serialization', () => {
    it('should not expose plaintext in toString', async () => {
      const password = await Password.fromPlaintext('Test123!');
      expect(password.toString()).toBe('[REDACTED]');
      expect(password.toString()).not.toContain('Test123!');
    });

    it('should not expose plaintext in toJSON', async () => {
      const password = await Password.fromPlaintext('Test123!');
      expect(password.toJSON()).toBe('[REDACTED]');
    });

    it('should not expose plaintext in JSON.stringify', async () => {
      const password = await Password.fromPlaintext('Test123!');
      const json = JSON.stringify({ password });
      expect(json).toBe('{"password":"[REDACTED]"}');
      expect(json).not.toContain('Test123!');
    });
  });
});
