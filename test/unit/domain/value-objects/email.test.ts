/**
 * Unit Tests: Email Value Object
 * Comprehensive tests for email validation and normalization
 */

import { describe, it, expect } from '@jest/globals';
import { Email } from '@domain/value-objects/index.js';
import { ValidationError } from '@utils/errors.js';

describe('Email Value Object', () => {
  describe('valid emails', () => {
    it('should accept standard email format', () => {
      const email = Email.from('user@example.com');
      expect(email.value).toBe('user@example.com');
    });

    it('should accept email with subdomain', () => {
      const email = Email.from('user@mail.example.com');
      expect(email.value).toBe('user@mail.example.com');
    });

    it('should accept email with plus addressing', () => {
      const email = Email.from('user+tag@example.com');
      expect(email.value).toBe('user+tag@example.com');
    });

    it('should accept email with dots in local part', () => {
      const email = Email.from('first.last@example.com');
      expect(email.value).toBe('first.last@example.com');
    });

    it('should accept email with numbers', () => {
      const email = Email.from('user123@example456.com');
      expect(email.value).toBe('user123@example456.com');
    });

    it('should accept email with hyphens in domain', () => {
      const email = Email.from('user@my-domain.com');
      expect(email.value).toBe('user@my-domain.com');
    });

    it('should normalize email to lowercase', () => {
      const email = Email.from('User@Example.COM');
      expect(email.value).toBe('user@example.com');
    });

    it('should trim whitespace', () => {
      const email = Email.from('  user@example.com  ');
      expect(email.value).toBe('user@example.com');
    });
  });

  describe('invalid emails', () => {
    it('should reject empty string', () => {
      expect(() => Email.from('')).toThrow(ValidationError);
      expect(() => Email.from('')).toThrow('Email cannot be empty');
    });

    it('should reject email without @', () => {
      expect(() => Email.from('userexample.com')).toThrow(ValidationError);
    });

    it('should reject email without domain', () => {
      expect(() => Email.from('user@')).toThrow(ValidationError);
    });

    it('should reject email without local part', () => {
      expect(() => Email.from('@example.com')).toThrow(ValidationError);
    });

    it('should reject email with spaces', () => {
      expect(() => Email.from('user name@example.com')).toThrow(ValidationError);
    });

    it('should reject email with multiple @ symbols', () => {
      expect(() => Email.from('user@@example.com')).toThrow(ValidationError);
    });

    it('should reject email without TLD', () => {
      expect(() => Email.from('user@example')).toThrow(ValidationError);
    });
  });

  describe('equality and comparison', () => {
    it('should treat emails as equal regardless of case', () => {
      const email1 = Email.from('user@example.com');
      const email2 = Email.from('USER@EXAMPLE.COM');
      expect(email1.equals(email2)).toBe(true);
    });

    it('should detect different emails', () => {
      const email1 = Email.from('user1@example.com');
      const email2 = Email.from('user2@example.com');
      expect(email1.equals(email2)).toBe(false);
    });

    it('should handle null comparison gracefully', () => {
      const email = Email.from('user@example.com');
      expect(email.equals(null as any)).toBe(false);
    });

    it('should handle undefined comparison gracefully', () => {
      const email = Email.from('user@example.com');
      expect(email.equals(undefined as any)).toBe(false);
    });
  });

  describe('serialization', () => {
    it('should serialize to JSON as string', () => {
      const email = Email.from('user@example.com');
      const json = JSON.stringify({ email });
      expect(json).toBe('{"email":"user@example.com"}');
    });

    it('should convert to string', () => {
      const email = Email.from('user@example.com');
      expect(email.toString()).toBe('user@example.com');
    });
  });

  describe('domain extraction', () => {
    it('should extract domain from email', () => {
      const email = Email.from('user@example.com');
      expect(email.domain).toBe('example.com');
    });

    it('should extract subdomain correctly', () => {
      const email = Email.from('user@mail.example.com');
      expect(email.domain).toBe('mail.example.com');
    });
  });

  describe('masking for privacy', () => {
    it('should mask email for display', () => {
      const email = Email.from('user@example.com');
      expect(email.masked).toMatch(/^u\*\*\*@example\.com$/);
    });

    it('should mask short email', () => {
      const email = Email.from('a@example.com');
      expect(email.masked).toMatch(/^a\*@example\.com$/);
    });
  });
});
