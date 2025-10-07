/**
 * Money Value Object - Comprehensive Tests
 * Tests: 25+ comprehensive test cases
 */

import { describe, it, expect } from '@jest/globals';
import { ValidationError } from '@utils/errors.js';
import { Money } from '@domain/value-objects/index.js';

describe('Money Value Object', () => {
  describe('Creation', () => {
    it('should create money with default currency (USD)', () => {
      const money = Money.create(1000);
      expect(money.amount).toBe(1000);
      expect(money.currency).toBe('USD');
    });

    it('should create money with specified currency', () => {
      const money = Money.create(1000, 'EUR');
      expect(money.amount).toBe(1000);
      expect(money.currency).toBe('EUR');
    });

    it('should create money from major amount', () => {
      const money = Money.fromMajor(10.50, 'USD');
      expect(money.amount).toBe(1050);
      expect(money.currency).toBe('USD');
    });

    it('should create zero money', () => {
      const money = Money.create(0, 'USD');
      expect(money.amount).toBe(0);
      expect(money.isZero()).toBe(true);
    });

    it('should round fractional cents', () => {
      const money = Money.create(100.7, 'USD');
      expect(money.amount).toBe(101);
    });

    it('should normalize currency to uppercase', () => {
      const money = Money.create(1000, 'usd');
      expect(money.currency).toBe('USD');
    });

    it('should support EUR currency', () => {
      const money = Money.create(1000, 'EUR');
      expect(money.currency).toBe('EUR');
    });

    it('should support GBP currency', () => {
      const money = Money.create(1000, 'GBP');
      expect(money.currency).toBe('GBP');
    });

    it('should support INR currency', () => {
      const money = Money.create(1000, 'INR');
      expect(money.currency).toBe('INR');
    });
  });

  describe('Validation', () => {
    it('should reject negative amount', () => {
      expect(() => Money.create(-100, 'USD')).toThrow(ValidationError);
      expect(() => Money.create(-100, 'USD')).toThrow('Money amount cannot be negative');
    });

    it('should reject unsupported currency', () => {
      expect(() => Money.create(1000, 'JPY')).toThrow(ValidationError);
      expect(() => Money.create(1000, 'JPY')).toThrow('Unsupported currency: JPY');
    });

    it('should reject invalid currency code', () => {
      expect(() => Money.create(1000, 'ABC')).toThrow(ValidationError);
      expect(() => Money.create(1000, 'XYZ')).toThrow(ValidationError);
    });
  });

  describe('Conversion', () => {
    it('should convert to major amount', () => {
      const money = Money.create(1050, 'USD');
      expect(money.toMajor()).toBe(10.50);
    });

    it('should convert zero to major amount', () => {
      const money = Money.create(0, 'USD');
      expect(money.toMajor()).toBe(0);
    });

    it('should handle rounding in fromMajor', () => {
      const money = Money.fromMajor(10.555, 'USD');
      expect(money.amount).toBe(1056);
    });

    it('should convert to string with formatting', () => {
      const money = Money.create(1050, 'USD');
      expect(money.toString()).toBe('10.50 USD');
    });

    it('should format zero correctly', () => {
      const money = Money.create(0, 'EUR');
      expect(money.toString()).toBe('0.00 EUR');
    });
  });

  describe('Arithmetic - Addition', () => {
    it('should add money with same currency', () => {
      const money1 = Money.create(1000, 'USD');
      const money2 = Money.create(500, 'USD');
      const result = money1.add(money2);
      expect(result.amount).toBe(1500);
      expect(result.currency).toBe('USD');
    });

    it('should add zero money', () => {
      const money1 = Money.create(1000, 'USD');
      const money2 = Money.create(0, 'USD');
      const result = money1.add(money2);
      expect(result.amount).toBe(1000);
    });

    it('should reject addition with different currencies', () => {
      const money1 = Money.create(1000, 'USD');
      const money2 = Money.create(500, 'EUR');
      expect(() => money1.add(money2)).toThrow(ValidationError);
      expect(() => money1.add(money2)).toThrow('Cannot add money with different currencies');
    });
  });

  describe('Arithmetic - Subtraction', () => {
    it('should subtract money with same currency', () => {
      const money1 = Money.create(1000, 'USD');
      const money2 = Money.create(300, 'USD');
      const result = money1.subtract(money2);
      expect(result.amount).toBe(700);
      expect(result.currency).toBe('USD');
    });

    it('should subtract to zero', () => {
      const money1 = Money.create(1000, 'USD');
      const money2 = Money.create(1000, 'USD');
      const result = money1.subtract(money2);
      expect(result.amount).toBe(0);
      expect(result.isZero()).toBe(true);
    });

    it('should reject subtraction resulting in negative', () => {
      const money1 = Money.create(500, 'USD');
      const money2 = Money.create(1000, 'USD');
      expect(() => money1.subtract(money2)).toThrow(ValidationError);
      expect(() => money1.subtract(money2)).toThrow('Money amount cannot be negative');
    });

    it('should reject subtraction with different currencies', () => {
      const money1 = Money.create(1000, 'USD');
      const money2 = Money.create(500, 'EUR');
      expect(() => money1.subtract(money2)).toThrow(ValidationError);
      expect(() => money1.subtract(money2)).toThrow('Cannot subtract money with different currencies');
    });
  });

  describe('Arithmetic - Multiplication', () => {
    it('should multiply money by factor', () => {
      const money = Money.create(1000, 'USD');
      const result = money.multiply(2);
      expect(result.amount).toBe(2000);
      expect(result.currency).toBe('USD');
    });

    it('should multiply by zero', () => {
      const money = Money.create(1000, 'USD');
      const result = money.multiply(0);
      expect(result.amount).toBe(0);
      expect(result.isZero()).toBe(true);
    });

    it('should multiply by decimal factor', () => {
      const money = Money.create(1000, 'USD');
      const result = money.multiply(1.5);
      expect(result.amount).toBe(1500);
    });

    it('should round multiplication result', () => {
      const money = Money.create(100, 'USD');
      const result = money.multiply(1.333);
      expect(result.amount).toBe(133);
    });
  });

  describe('Query Methods', () => {
    it('should identify zero money', () => {
      const zero = Money.create(0, 'USD');
      const nonZero = Money.create(100, 'USD');
      expect(zero.isZero()).toBe(true);
      expect(nonZero.isZero()).toBe(false);
    });

    it('should identify positive money', () => {
      const positive = Money.create(100, 'USD');
      const zero = Money.create(0, 'USD');
      expect(positive.isPositive()).toBe(true);
      expect(zero.isPositive()).toBe(false);
    });
  });

  describe('Large Amounts', () => {
    it('should handle large amounts (millions)', () => {
      const money = Money.fromMajor(1000000, 'USD');
      expect(money.amount).toBe(100000000);
      expect(money.toMajor()).toBe(1000000);
    });

    it('should handle addition of large amounts', () => {
      const money1 = Money.fromMajor(1000000, 'USD');
      const money2 = Money.fromMajor(500000, 'USD');
      const result = money1.add(money2);
      expect(result.toMajor()).toBe(1500000);
    });
  });

  describe('Precision', () => {
    it('should maintain precision in conversions', () => {
      const money = Money.fromMajor(12.34, 'USD');
      expect(money.amount).toBe(1234);
      expect(money.toMajor()).toBe(12.34);
    });

    it('should format with two decimal places', () => {
      const money = Money.create(1234, 'USD');
      expect(money.toString()).toBe('12.34 USD');
    });

    it('should handle single cent', () => {
      const money = Money.create(1, 'USD');
      expect(money.toMajor()).toBe(0.01);
      expect(money.toString()).toBe('0.01 USD');
    });
  });
});
