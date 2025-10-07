import { describe, it, expect } from '@jest/globals';
import { ContentScore, HashtagValue } from '../../../../src/domain/value-objects/index.js';

describe('ContentScore Value Object', () => {
  describe('creation', () => {
    it('should create a valid content score', () => {
      const score = ContentScore.from(500000);

      expect(score.value).toBe(500000);
    });

    it('should validate minimum score', () => {
      expect(() => ContentScore.from(-1)).toThrow();
    });

    it('should validate maximum score', () => {
      expect(() => ContentScore.from(1000001)).toThrow();
    });

    it('should accept boundary values', () => {
      const min = ContentScore.from(0);
      const max = ContentScore.from(1000000);

      expect(min.value).toBe(0);
      expect(max.value).toBe(1000000);
    });
  });

  describe('comparison', () => {
    it('should compare scores correctly', () => {
      const score1 = ContentScore.from(100);
      const score2 = ContentScore.from(200);

      expect(score1.isLessThan(score2)).toBe(true);
      expect(score2.isGreaterThan(score1)).toBe(true);
    });

    it('should detect equality', () => {
      const score1 = ContentScore.from(150);
      const score2 = ContentScore.from(150);

      expect(score1.equals(score2)).toBe(true);
    });

    it('should handle edge cases', () => {
      const zero = ContentScore.from(0);
      const max = ContentScore.from(1000000);

      expect(zero.isLessThan(max)).toBe(true);
      expect(max.isGreaterThan(zero)).toBe(true);
    });
  });

  describe('arithmetic', () => {
    it('should add scores', () => {
      const score1 = ContentScore.from(300);
      const score2 = ContentScore.from(200);

      const result = score1.add(score2);

      expect(result.value).toBe(500);
    });

    it('should subtract scores', () => {
      const score1 = ContentScore.from(500);
      const score2 = ContentScore.from(200);

      const result = score1.subtract(score2);

      expect(result.value).toBe(300);
    });

    it('should multiply scores', () => {
      const score = ContentScore.from(100);

      const result = score.multiply(3);

      expect(result.value).toBe(300);
    });

    it('should handle overflow in addition', () => {
      const score1 = ContentScore.from(900000);
      const score2 = ContentScore.from(200000);

      expect(() => score1.add(score2)).toThrow();
    });

    it('should handle underflow in subtraction', () => {
      const score1 = ContentScore.from(100);
      const score2 = ContentScore.from(200);

      expect(() => score1.subtract(score2)).toThrow();
    });
  });
});

describe('HashtagValue Value Object', () => {
  describe('creation', () => {
    it('should create a valid hashtag', () => {
      const hashtag = HashtagValue.from('technology');

      expect(hashtag.value).toBe('technology');
    });

    it('should normalize to lowercase', () => {
      const hashtag = HashtagValue.from('TECHNOLOGY');

      expect(hashtag.value).toBe('technology');
    });

    it('should reject empty hashtags', () => {
      expect(() => HashtagValue.from('')).toThrow();
    });

    it('should reject invalid characters', () => {
      expect(() => HashtagValue.from('tech-nology')).toThrow();
      expect(() => HashtagValue.from('tech nology')).toThrow();
      expect(() => HashtagValue.from('tech@nology')).toThrow();
    });

    it('should accept valid alphanumeric with underscores', () => {
      const hashtag1 = HashtagValue.from('tech_news');
      const hashtag2 = HashtagValue.from('ai2024');
      const hashtag3 = HashtagValue.from('web3_development');

      expect(hashtag1.value).toBe('tech_news');
      expect(hashtag2.value).toBe('ai2024');
      expect(hashtag3.value).toBe('web3_development');
    });

    it('should reject hashtags starting with numbers', () => {
      expect(() => HashtagValue.from('2024tech')).toThrow();
    });

    it('should enforce maximum length', () => {
      const longTag = 'a'.repeat(65);
      expect(() => HashtagValue.from(longTag)).toThrow();
    });

    it('should accept maximum valid length', () => {
      const maxTag = 'a'.repeat(64);
      const hashtag = HashtagValue.from(maxTag);

      expect(hashtag.value).toHaveLength(64);
    });
  });

  describe('comparison', () => {
    it('should detect equal hashtags', () => {
      const hashtag1 = HashtagValue.from('coding');
      const hashtag2 = HashtagValue.from('coding');

      expect(hashtag1.equals(hashtag2)).toBe(true);
    });

    it('should be case-insensitive in comparison', () => {
      const hashtag1 = HashtagValue.from('Coding');
      const hashtag2 = HashtagValue.from('CODING');

      expect(hashtag1.equals(hashtag2)).toBe(true);
    });

    it('should detect different hashtags', () => {
      const hashtag1 = HashtagValue.from('coding');
      const hashtag2 = HashtagValue.from('programming');

      expect(hashtag1.equals(hashtag2)).toBe(false);
    });
  });
});

describe('Edge Cases and Stress Tests', () => {
  describe('ContentScore stress tests', () => {
    it('should handle rapid score calculations', () => {
      const scores = Array.from({ length: 1000 }, (_, i) =>
        ContentScore.from(i * 1000)
      );

      expect(scores).toHaveLength(1000);
      expect(scores[0].value).toBe(0);
      expect(scores[999].value).toBe(999000);
    });

    it('should maintain precision with large numbers', () => {
      const score = ContentScore.from(999999);

      expect(score.value).toBe(999999);
      expect(typeof score.value).toBe('number');
    });
  });

  describe('HashtagValue stress tests', () => {
    it('should handle many hashtag creations', () => {
      const hashtags = Array.from({ length: 100 }, (_, i) =>
        HashtagValue.from(`tag${i}`)
      );

      expect(hashtags).toHaveLength(100);
      expect(hashtags[0].value).toBe('tag0');
      expect(hashtags[99].value).toBe('tag99');
    });

    it('should handle unicode in rejection', () => {
      expect(() => HashtagValue.from('tech🚀')).toThrow();
      expect(() => HashtagValue.from('кодинг')).toThrow(); // Cyrillic
      expect(() => HashtagValue.from('コーディング')).toThrow(); // Japanese
    });

    it('should handle special characters in rejection', () => {
      const specialChars = ['!', '@', '#', '$', '%', '^', '&', '*', '(', ')', '-', '+', '=', '[', ']', '{', '}', '|', '\\', ';', ':', '"', "'", '<', '>', ',', '.', '?', '/'];

      for (const char of specialChars) {
        expect(() => HashtagValue.from(`tech${char}tag`)).toThrow();
      }
    });
  });
});
