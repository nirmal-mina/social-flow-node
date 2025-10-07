/**
 * URL Value Object - Comprehensive Tests
 * Tests: 15+ comprehensive test cases
 */

import { describe, it, expect } from '@jest/globals';
import { ValidationError } from '@utils/errors.js';
import { URLValue } from '@domain/value-objects/index.js';

describe('URL Value Object', () => {
  describe('Valid URLs', () => {
    it('should create URL with http protocol', () => {
      const url = URLValue.from('http://example.com');
      expect(url.value).toBe('http://example.com');
    });

    it('should create URL with https protocol', () => {
      const url = URLValue.from('https://example.com');
      expect(url.value).toBe('https://example.com');
    });

    it('should create URL with path', () => {
      const url = URLValue.from('https://example.com/path/to/resource');
      expect(url.value).toBe('https://example.com/path/to/resource');
      expect(url.pathname).toBe('/path/to/resource');
    });

    it('should create URL with query parameters', () => {
      const url = URLValue.from('https://example.com?foo=bar&baz=qux');
      expect(url.value).toBe('https://example.com?foo=bar&baz=qux');
      expect(url.searchParams.get('foo')).toBe('bar');
      expect(url.searchParams.get('baz')).toBe('qux');
    });

    it('should create URL with port', () => {
      const url = URLValue.from('https://example.com:8080/path');
      expect(url.value).toBe('https://example.com:8080/path');
    });

    it('should create URL with subdomain', () => {
      const url = URLValue.from('https://api.example.com');
      expect(url.value).toBe('https://api.example.com');
      expect(url.hostname).toBe('api.example.com');
    });

    it('should trim whitespace from URL', () => {
      const url = URLValue.from('  https://example.com  ');
      expect(url.value).toBe('https://example.com');
    });

    it('should create long URL up to max length', () => {
      const longPath = 'a'.repeat(2000);
      const longUrl = `https://example.com/${longPath}`;
      const url = URLValue.from(longUrl);
      expect(url.value).toBe(longUrl);
    });
  });

  describe('Invalid URLs', () => {
    it('should reject empty URL', () => {
      expect(() => URLValue.from('')).toThrow(ValidationError);
      expect(() => URLValue.from('')).toThrow('URL cannot be empty');
    });

    it('should reject URL with only whitespace', () => {
      expect(() => URLValue.from('   ')).toThrow(ValidationError);
      expect(() => URLValue.from('   ')).toThrow('URL cannot be empty');
    });

    it('should reject URL longer than 2048 characters', () => {
      const longPath = 'a'.repeat(2050);
      const longUrl = `https://example.com/${longPath}`;
      expect(() => URLValue.from(longUrl)).toThrow(ValidationError);
      expect(() => URLValue.from(longUrl)).toThrow('URL must be at most 2048 characters');
    });

    it('should reject URL without protocol', () => {
      expect(() => URLValue.from('example.com')).toThrow(ValidationError);
      expect(() => URLValue.from('example.com')).toThrow('Invalid URL format');
    });

    it('should reject URL with invalid protocol (ftp)', () => {
      expect(() => URLValue.from('ftp://example.com')).toThrow(ValidationError);
      expect(() => URLValue.from('ftp://example.com')).toThrow('URL protocol must be http or https');
    });

    it('should reject URL with invalid protocol (file)', () => {
      expect(() => URLValue.from('file:///path/to/file')).toThrow(ValidationError);
      expect(() => URLValue.from('file:///path/to/file')).toThrow('URL protocol must be http or https');
    });

    it('should reject malformed URL', () => {
      expect(() => URLValue.from('not a url')).toThrow(ValidationError);
      expect(() => URLValue.from('http://')).toThrow(ValidationError);
      expect(() => URLValue.from('https://')).toThrow(ValidationError);
    });
  });

  describe('URL Properties', () => {
    it('should extract protocol', () => {
      const url = URLValue.from('https://example.com');
      expect(url.protocol).toBe('https:');
    });

    it('should extract hostname', () => {
      const url = URLValue.from('https://api.example.com:8080/path');
      expect(url.hostname).toBe('api.example.com');
    });

    it('should extract pathname', () => {
      const url = URLValue.from('https://example.com/path/to/resource');
      expect(url.pathname).toBe('/path/to/resource');
    });

    it('should identify secure URLs', () => {
      const secureUrl = URLValue.from('https://example.com');
      const insecureUrl = URLValue.from('http://example.com');
      expect(secureUrl.isSecure()).toBe(true);
      expect(insecureUrl.isSecure()).toBe(false);
    });

    it('should get domain', () => {
      const url = URLValue.from('https://api.example.com/path');
      expect(url.getDomain()).toBe('api.example.com');
    });
  });

  describe('Equality', () => {
    it('should return true for equal URLs', () => {
      const url1 = URLValue.from('https://example.com');
      const url2 = URLValue.from('https://example.com');
      expect(url1.equals(url2)).toBe(true);
    });

    it('should return false for different URLs', () => {
      const url1 = URLValue.from('https://example.com');
      const url2 = URLValue.from('https://other.com');
      expect(url1.equals(url2)).toBe(false);
    });

    it('should return false when comparing with null', () => {
      const url = URLValue.from('https://example.com');
      expect(url.equals(null)).toBe(false);
    });

    it('should return false when comparing with undefined', () => {
      const url = URLValue.from('https://example.com');
      expect(url.equals(undefined)).toBe(false);
    });
  });

  describe('Serialization', () => {
    it('should convert to string', () => {
      const url = URLValue.from('https://example.com/path');
      expect(url.toString()).toBe('https://example.com/path');
    });

    it('should convert to JSON', () => {
      const url = URLValue.from('https://example.com');
      expect(url.toJSON()).toBe('https://example.com');
      expect(JSON.stringify({ url })).toBe('{"url":"https://example.com"}');
    });
  });
});
