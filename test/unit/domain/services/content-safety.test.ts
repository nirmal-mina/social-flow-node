import { ContentSafetyService } from '../../../../src/domain/services/content-safety.js';
import { ValidationError } from '../../../../src/utils/errors.js';
import { PrivacyLevel } from '../../../../src/domain/value-objects/index.js';

describe('ContentSafetyService', () => {
  describe('sanitizeHTML', () => {
    it('should remove script tags and content', () => {
      const input = '<script>alert("xss")</script><p>Hello</p>';
      const result = ContentSafetyService.sanitizeHTML(input);
      expect(result).not.toContain('script');
      expect(result).toContain('<p>Hello</p>');
    });

    it('should remove style tags and content', () => {
      const input = '<style>body{color:red}</style><p>Text</p>';
      const result = ContentSafetyService.sanitizeHTML(input);
      expect(result).not.toContain('style');
      expect(result).toContain('<p>Text</p>');
    });

    it('should remove event handlers', () => {
      const input = '<a onclick="alert(1)">Link</a>';
      const result = ContentSafetyService.sanitizeHTML(input);
      expect(result).not.toContain('onclick');
    });

    it('should remove javascript: protocol', () => {
      const input = '<a href="javascript:alert(1)">Link</a>';
      const result = ContentSafetyService.sanitizeHTML(input);
      expect(result).not.toContain('javascript:');
    });

    it('should remove data: protocol', () => {
      const input = '<img src="data:text/html,<script>alert(1)</script>">';
      const result = ContentSafetyService.sanitizeHTML(input);
      expect(result).not.toContain('data:');
    });

    it('should keep allowed tags', () => {
      const input = '<p><strong>Bold</strong> and <em>italic</em></p>';
      const result = ContentSafetyService.sanitizeHTML(input);
      expect(result).toContain('<p>');
      expect(result).toContain('<strong>');
      expect(result).toContain('<em>');
    });

    it('should remove disallowed tags', () => {
      const input = '<p>Safe</p><iframe src="evil.com"></iframe>';
      const result = ContentSafetyService.sanitizeHTML(input);
      expect(result).toContain('<p>Safe</p>');
      expect(result).not.toContain('iframe');
    });
  });

  describe('sanitizeText', () => {
    it('should normalize Unicode', () => {
      const input = 'Café'; // with combining characters
      const result = ContentSafetyService.sanitizeText(input);
      expect(result).toBe('Café');
    });

    it('should remove control characters except newline and tab', () => {
      const input = 'Hello\x00\x1FWorld';
      const result = ContentSafetyService.sanitizeText(input);
      expect(result).not.toContain('\x00');
      expect(result).not.toContain('\x1F');
      // Note: sanitizeText normalizes all whitespace to single spaces
      expect(result).toBe('HelloWorld');
    });

    it('should detect and mark suspicious Unicode confusables', () => {
      const input = 'Googlе'; // Cyrillic 'е' instead of Latin 'e'
      const result = ContentSafetyService.sanitizeText(input);
      expect(result).toContain('[SUSPICIOUS]');
    });

    it('should remove zero-width characters', () => {
      const input = 'H\u200Bel\u200Clo\u200DW\uFEFForld';
      const result = ContentSafetyService.sanitizeText(input);
      expect(result).not.toContain('\u200B');
      expect(result).not.toContain('\u200C');
      expect(result).not.toContain('\u200D');
      expect(result).not.toContain('\uFEFF');
    });

    it('should remove right-to-left override', () => {
      const input = 'Hello\u202EWorld';
      const result = ContentSafetyService.sanitizeText(input);
      expect(result).not.toContain('\u202E');
    });

    it('should remove excessive whitespace', () => {
      const input = '  Multiple   spaces   here  ';
      const result = ContentSafetyService.sanitizeText(input);
      expect(result).toBe('Multiple spaces here');
    });
  });

  describe('validateURL', () => {
    it('should accept http and https URLs', () => {
      expect(ContentSafetyService.validateURL('http://example.com').valid).toBe(true);
      expect(ContentSafetyService.validateURL('https://example.com').valid).toBe(true);
    });

    it('should reject non-http/https protocols', () => {
      const result = ContentSafetyService.validateURL('ftp://example.com');
      expect(result.valid).toBe(false);
      expect(result.reason).toContain('http or https');
    });

    it('should reject javascript: URLs', () => {
      const result = ContentSafetyService.validateURL('javascript:alert(1)');
      expect(result.valid).toBe(false);
    });

    it('should reject data: URLs', () => {
      const result = ContentSafetyService.validateURL('data:text/html,<script>alert(1)</script>');
      expect(result.valid).toBe(false);
    });

    it('should reject localhost and internal IPs', () => {
      expect(ContentSafetyService.validateURL('http://localhost/api').valid).toBe(false);
      expect(ContentSafetyService.validateURL('http://127.0.0.1/api').valid).toBe(false);
      expect(ContentSafetyService.validateURL('http://192.168.1.1/api').valid).toBe(false);
      expect(ContentSafetyService.validateURL('http://10.0.0.1/api').valid).toBe(false);
    });

    it('should reject cloud metadata endpoints', () => {
      const result = ContentSafetyService.validateURL('http://169.254.169.254/latest/meta-data');
      expect(result.valid).toBe(false);
      expect(result.reason).toContain('Metadata endpoint');
    });

    it('should reject invalid URL format', () => {
      const result = ContentSafetyService.validateURL('not-a-valid-url');
      expect(result.valid).toBe(false);
      expect(result.reason).toContain('http or https');
    });
  });

  describe('validateHashtag', () => {
    it('should accept valid hashtags', () => {
      expect(ContentSafetyService.validateHashtag('coding').valid).toBe(true);
      expect(ContentSafetyService.validateHashtag('web_dev').valid).toBe(true);
      expect(ContentSafetyService.validateHashtag('js2024').valid).toBe(true);
    });

    it('should reject hashtags that are too short', () => {
      const result = ContentSafetyService.validateHashtag('a');
      expect(result.valid).toBe(false);
      expect(result.reason).toContain('too short');
    });

    it('should reject hashtags that are too long', () => {
      const result = ContentSafetyService.validateHashtag('a'.repeat(101));
      expect(result.valid).toBe(false);
      expect(result.reason).toContain('too long');
    });

    it('should reject hashtags with invalid characters', () => {
      const result = ContentSafetyService.validateHashtag('hello-world');
      expect(result.valid).toBe(false);
      expect(result.reason).toContain('invalid characters');
    });

    it('should reject all-numeric hashtags', () => {
      const result = ContentSafetyService.validateHashtag('12345');
      expect(result.valid).toBe(false);
      expect(result.reason).toContain('All-numeric');
    });
  });

  describe('validateMention', () => {
    it('should accept valid handles', () => {
      expect(ContentSafetyService.validateMention('alice').valid).toBe(true);
      expect(ContentSafetyService.validateMention('alice_123').valid).toBe(true);
    });

    it('should reject handles that are too short', () => {
      const result = ContentSafetyService.validateMention('ab');
      expect(result.valid).toBe(false);
      expect(result.reason).toContain('too short');
    });

    it('should reject handles that are too long', () => {
      const result = ContentSafetyService.validateMention('a'.repeat(31));
      expect(result.valid).toBe(false);
      expect(result.reason).toContain('too long');
    });

    it('should reject handles with invalid characters', () => {
      const result = ContentSafetyService.validateMention('alice-123');
      expect(result.valid).toBe(false);
      expect(result.reason).toContain('invalid characters');
    });

    it('should reject handles that do not start with a letter', () => {
      const result = ContentSafetyService.validateMention('123alice');
      expect(result.valid).toBe(false);
      expect(result.reason).toContain('must start with a letter');
    });
  });

  describe('detectSpamPatterns', () => {
    it('should detect excessive capitalization', () => {
      const patterns = ContentSafetyService.detectSpamPatterns('BUY NOW THIS IS AMAZING DEAL!!!');
      const excessiveCaps = patterns.find(p => p.type === 'excessive_caps');
      expect(excessiveCaps).toBeDefined();
      expect(excessiveCaps!.score).toBeGreaterThan(0);
    });

    it('should detect repeated characters', () => {
      const patterns = ContentSafetyService.detectSpamPatterns('Hellooooooo worlddddddd!!!!!');
      const repeatedChars = patterns.find(p => p.type === 'repeated_chars');
      expect(repeatedChars).toBeDefined();
    });

    it('should detect multiple URLs', () => {
      const patterns = ContentSafetyService.detectSpamPatterns('Check http://a.com http://b.com http://c.com http://d.com');
      const multipleUrls = patterns.find(p => p.type === 'multiple_urls');
      expect(multipleUrls).toBeDefined();
    });

    it('should detect spam keywords', () => {
      const patterns = ContentSafetyService.detectSpamPatterns('Click here to buy now! Limited time offer!');
      const spamKeywords = patterns.find(p => p.type === 'spam_keywords');
      expect(spamKeywords).toBeDefined();
    });
  });

  describe('calculateSpamScore', () => {
    it('should return 0 for normal text', () => {
      const score = ContentSafetyService.calculateSpamScore('Hello world, how are you?');
      expect(score).toBe(0);
    });

    it('should return a high score for obvious spam', () => {
      const score = ContentSafetyService.calculateSpamScore('BUY NOW!!! CLICK HERE!!! http://spam.com http://spam2.com');
      expect(score).toBeGreaterThan(0.5);
    });

    it('should never exceed 1.0', () => {
      const score = ContentSafetyService.calculateSpamScore('BUY NOW CLICK HERE FREE MONEY ACT NOW AAAAAAAAAA!!!!!');
      expect(score).toBeLessThanOrEqual(1.0);
    });
  });

  describe('validateContentLength', () => {
    it('should accept valid post length', () => {
      expect(ContentSafetyService.validateContentLength('Hello world', 'post').valid).toBe(true);
    });

    it('should reject empty post', () => {
      const result = ContentSafetyService.validateContentLength('', 'post');
      expect(result.valid).toBe(false);
      expect(result.reason).toContain('too short');
    });

    it('should reject post that is too long', () => {
      const result = ContentSafetyService.validateContentLength('a'.repeat(5001), 'post');
      expect(result.valid).toBe(false);
      expect(result.reason).toContain('too long');
    });

    it('should accept valid comment length', () => {
      expect(ContentSafetyService.validateContentLength('Nice post!', 'comment').valid).toBe(true);
    });

    it('should accept empty bio', () => {
      expect(ContentSafetyService.validateContentLength('', 'bio').valid).toBe(true);
    });

    it('should reject display_name that is too long', () => {
      const result = ContentSafetyService.validateContentLength('a'.repeat(51), 'display_name');
      expect(result.valid).toBe(false);
      expect(result.reason).toContain('too long');
    });
  });

  describe('validateFileUpload', () => {
    it('should accept valid image upload', () => {
      const result = ContentSafetyService.validateFileUpload({
        filename: 'photo.jpg',
        mimeType: 'image/jpeg',
        size: 5 * 1024 * 1024,
        type: 'image',
      });
      expect(result.valid).toBe(true);
    });

    it('should reject image that is too large', () => {
      const result = ContentSafetyService.validateFileUpload({
        filename: 'photo.jpg',
        mimeType: 'image/jpeg',
        size: 11 * 1024 * 1024,
        type: 'image',
      });
      expect(result.valid).toBe(false);
      expect(result.reason).toContain('too large');
    });

    it('should reject invalid MIME type', () => {
      const result = ContentSafetyService.validateFileUpload({
        filename: 'file.exe',
        mimeType: 'application/x-msdownload',
        size: 1024,
        type: 'image',
      });
      expect(result.valid).toBe(false);
      expect(result.reason).toContain('Invalid MIME type');
    });

    it('should reject path traversal in filename', () => {
      const result = ContentSafetyService.validateFileUpload({
        filename: '../../../etc/passwd',
        mimeType: 'text/plain',
        size: 1024,
        type: 'document',
      });
      expect(result.valid).toBe(false);
      expect(result.reason).toContain('path traversal');
    });

    it('should reject mismatched file extension and MIME type', () => {
      const result = ContentSafetyService.validateFileUpload({
        filename: 'photo.exe',
        mimeType: 'image/jpeg',
        size: 1024,
        type: 'image',
      });
      expect(result.valid).toBe(false);
      expect(result.reason).toContain('extension does not match');
    });
  });

  describe('checkContentRateLimit', () => {
    it('should not rate limit for reasonable posting', () => {
      const result = ContentSafetyService.checkContentRateLimit({
        recentPostCount: 3,
        timeWindowMinutes: 60,
        userAccountAgeDays: 30,
      });
      expect(result.limited).toBe(false);
    });

    it('should rate limit new accounts posting too frequently', () => {
      const result = ContentSafetyService.checkContentRateLimit({
        recentPostCount: 10,
        timeWindowMinutes: 60,
        userAccountAgeDays: 0,
      });
      expect(result.limited).toBe(true);
      expect(result.reason).toContain('Rate limit exceeded');
      expect(result.delaySeconds).toBeGreaterThan(0);
    });

    it('should have higher limits for established accounts', () => {
      const result = ContentSafetyService.checkContentRateLimit({
        recentPostCount: 10,
        timeWindowMinutes: 60,
        userAccountAgeDays: 30,
      });
      expect(result.limited).toBe(false);
    });
  });

  describe('canChangePrivacy', () => {
    it('should allow privacy changes without existing shares', () => {
      const result = ContentSafetyService.canChangePrivacy(PrivacyLevel.PUBLIC, PrivacyLevel.PRIVATE, false);
      expect(result.allowed).toBe(true);
    });

    it('should not allow making publicly shared content private', () => {
      const result = ContentSafetyService.canChangePrivacy(PrivacyLevel.PUBLIC, PrivacyLevel.PRIVATE, true);
      expect(result.allowed).toBe(false);
      expect(result.reason).toContain('publicly shared');
    });

    it('should allow making private content public', () => {
      const result = ContentSafetyService.canChangePrivacy(PrivacyLevel.PRIVATE, PrivacyLevel.PUBLIC, false);
      expect(result.allowed).toBe(true);
    });
  });
});
