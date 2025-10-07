/**
 * Unit Tests: Identifier Value Object
 * Tests for ID generation, validation, and edge cases
 */

import { describe, it, expect } from '@jest/globals';
import { Identifier } from '@domain/value-objects/index.js';
import { ValidationError } from '@utils/errors.js';

describe('Identifier Value Object', () => {
  describe('constructor', () => {
    it('should create identifier with valid value', () => {
      const id = new Identifier('user_12345');
      expect(id.value).toBe('user_12345');
    });

    it('should throw ValidationError for empty string', () => {
      expect(() => new Identifier('')).toThrow(ValidationError);
      expect(() => new Identifier('')).toThrow('Identifier cannot be empty');
    });

    it('should throw ValidationError for whitespace-only string', () => {
      expect(() => new Identifier('   ')).toThrow(ValidationError);
    });

    it('should throw ValidationError for string exceeding 128 characters', () => {
      const longId = 'a'.repeat(129);
      expect(() => new Identifier(longId)).toThrow(ValidationError);
      expect(() => new Identifier(longId)).toThrow('Identifier must be <= 128 characters');
    });

    it('should accept exactly 128 characters', () => {
      const id = new Identifier('a'.repeat(128));
      expect(id.value).toHaveLength(128);
    });

    it('should throw ValidationError for strings with special characters', () => {
      expect(() => new Identifier('user@#$%')).toThrow(ValidationError);
    });

    it('should allow alphanumeric and underscores', () => {
      const id = new Identifier('user_123_ABC');
      expect(id.value).toBe('user_123_ABC');
    });

    it('should allow hyphens', () => {
      const id = new Identifier('user-123-abc');
      expect(id.value).toBe('user-123-abc');
    });
  });

  describe('equals', () => {
    it('should return true for identical identifiers', () => {
      const id1 = new Identifier('user_123');
      const id2 = new Identifier('user_123');
      expect(id1.equals(id2)).toBe(true);
    });

    it('should return false for different identifiers', () => {
      const id1 = new Identifier('user_123');
      const id2 = new Identifier('user_456');
      expect(id1.equals(id2)).toBe(false);
    });

    it('should be case-sensitive', () => {
      const id1 = new Identifier('User_123');
      const id2 = new Identifier('user_123');
      expect(id1.equals(id2)).toBe(false);
    });

    it('should handle comparison with undefined', () => {
      const id = new Identifier('user_123');
      expect(id.equals(undefined as any)).toBe(false);
    });

    it('should handle comparison with null', () => {
      const id = new Identifier('user_123');
      expect(id.equals(null as any)).toBe(false);
    });
  });

  describe('toString', () => {
    it('should return the identifier value', () => {
      const id = new Identifier('user_123');
      expect(id.toString()).toBe('user_123');
    });

    it('should match value property', () => {
      const id = new Identifier('post_abc123');
      expect(id.toString()).toBe(id.value);
    });
  });

  describe('generate', () => {
    it('should generate valid identifier with default prefix', () => {
      const id = Identifier.generate('user');
      expect(id.value).toMatch(/^user_[a-zA-Z0-9_-]{21}$/);
    });

    it('should generate unique identifiers', () => {
      const ids = new Set();
      for (let i = 0; i < 1000; i++) {
        ids.add(Identifier.generate('test').value);
      }
      expect(ids.size).toBe(1000);
    });

    it('should generate identifiers with custom prefix', () => {
      const id = Identifier.generate('order');
      expect(id.value).toMatch(/^order_[a-zA-Z0-9_-]{21}$/);
    });

    it('should handle empty prefix', () => {
      const id = Identifier.generate('');
      expect(id.value).toMatch(/^[a-zA-Z0-9_-]{21}$/);
    });

    it('should throw for prefix with invalid characters', () => {
      expect(() => Identifier.generate('user@')).toThrow(ValidationError);
    });

    it('should generate URL-safe identifiers', () => {
      const id = Identifier.generate('post');
      expect(id.value).not.toContain('+');
      expect(id.value).not.toContain('/');
      expect(id.value).not.toContain('=');
    });
  });

  describe('edge cases', () => {
    it('should handle identifiers with numbers only', () => {
      const id = new Identifier('123456');
      expect(id.value).toBe('123456');
    });

    it('should handle single character identifier', () => {
      const id = new Identifier('a');
      expect(id.value).toBe('a');
    });

    it('should handle identifier with leading/trailing hyphens', () => {
      const id = new Identifier('-user-');
      expect(id.value).toBe('-user-');
    });

    it('should reject identifier with newlines', () => {
      expect(() => new Identifier('user\n123')).toThrow(ValidationError);
    });

    it('should reject identifier with tabs', () => {
      expect(() => new Identifier('user\t123')).toThrow(ValidationError);
    });

    it('should reject identifier with null bytes', () => {
      expect(() => new Identifier('user\x00123')).toThrow(ValidationError);
    });
  });

  describe('serialization', () => {
    it('should serialize to JSON as string', () => {
      const id = new Identifier('user_123');
      const json = JSON.stringify({ id });
      expect(json).toBe('{"id":"user_123"}');
    });

    it('should be usable as Map key', () => {
      const map = new Map();
      const id1 = new Identifier('user_1');
      const id2 = new Identifier('user_1');
      map.set(id1.value, 'data');
      expect(map.get(id2.value)).toBe('data');
    });
  });

  describe('performance', () => {
    it('should generate 10000 identifiers quickly', () => {
      const start = Date.now();
      for (let i = 0; i < 10000; i++) {
        Identifier.generate('perf');
      }
      const duration = Date.now() - start;
      expect(duration).toBeLessThan(1000); // Less than 1 second
    });

    it('should validate 10000 identifiers quickly', () => {
      const ids = Array.from({ length: 10000 }, (_, i) => `user_${i}`);
      const start = Date.now();
      ids.forEach(id => new Identifier(id));
      const duration = Date.now() - start;
      expect(duration).toBeLessThan(500); // Less than 0.5 seconds
    });
  });
});
