/**
 * Content Safety Service
 * Handles input sanitization, validation, and safety checks
 */

import { ValidationError } from '@utils/errors.js';
import type { PrivacyLevel } from '../value-objects/index.js';

// ============ Content Safety Service ============

export class ContentSafetyService {
  // Sanitization configuration
  private static readonly ALLOWED_HTML_TAGS = new Set([
    'p', 'br', 'strong', 'em', 'u', 's', 'a', 'blockquote', 'code', 'pre',
  ]);

  private static readonly ALLOWED_HTML_ATTRIBUTES = new Map([
    ['a', new Set(['href', 'title', 'rel'])],
  ]);

  private static readonly URL_PROTOCOLS_WHITELIST = new Set(['http', 'https']);

  // Unicode confusables detection
  private static readonly CONFUSABLE_PATTERNS = [
    // Cyrillic lookalikes
    { pattern: /[аеорсух]/gi, replacement: '[SUSPICIOUS]' },
    // Greek lookalikes
    { pattern: /[αβγδεζηθικλμνξοπρστυφχψω]/gi, replacement: '[SUSPICIOUS]' },
    // Zero-width characters
    { pattern: /[\u200B-\u200D\uFEFF]/g, replacement: '' },
    // Right-to-left override
    { pattern: /[\u202E]/g, replacement: '' },
  ];

  /**
   * Sanitize HTML content
   * Removes dangerous tags, scripts, and attributes
   */
  static sanitizeHTML(html: string): string {
    // Remove script tags and content
    let sanitized = html.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');
    
    // Remove style tags and content
    sanitized = sanitized.replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '');
    
    // Remove event handlers (onclick, onerror, etc.)
    sanitized = sanitized.replace(/\s*on\w+\s*=\s*["'][^"']*["']/gi, '');
    sanitized = sanitized.replace(/\s*on\w+\s*=\s*[^\s>]*/gi, '');
    
    // Remove javascript: protocol
    sanitized = sanitized.replace(/javascript:/gi, '');
    
    // Remove data: protocol (potential XSS vector)
    sanitized = sanitized.replace(/data:/gi, '');
    
    // Strip all tags except allowed ones
    sanitized = sanitized.replace(/<\/?([a-z][a-z0-9]*)\b[^>]*>/gi, (match, tag) => {
      if (this.ALLOWED_HTML_TAGS.has(tag.toLowerCase())) {
        return match;
      }
      return '';
    });
    
    return sanitized.trim();
  }

  /**
   * Sanitize plain text content
   * Removes control characters and normalizes Unicode
   */
  static sanitizeText(text: string): string {
    // Normalize Unicode (NFKC)
    let sanitized = text.normalize('NFKC');
    
    // Remove control characters (except newline, tab)
    sanitized = sanitized.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
    
    // Detect and remove Unicode confusables
    for (const { pattern, replacement } of this.CONFUSABLE_PATTERNS) {
      sanitized = sanitized.replace(pattern, replacement);
    }
    
    // Remove excessive whitespace
    sanitized = sanitized.replace(/\s+/g, ' ').trim();
    
    return sanitized;
  }

  /**
   * Validate URL safety
   */
  static validateURL(url: string): { valid: boolean; reason?: string } {
    try {
      // Basic URL validation without URL constructor
      if (!url.startsWith('http://') && !url.startsWith('https://')) {
        return { valid: false, reason: 'URL must use http or https protocol' };
      }
      
      // Extract hostname using regex
      const hostnameMatch = url.match(/^https?:\/\/([^/:]+)/);
      if (!hostnameMatch) {
        return { valid: false, reason: 'Invalid URL format' };
      }
      
      const hostname = hostnameMatch[1]!.toLowerCase();
      
      // Check for localhost/internal IPs (SSRF prevention)
      if (
        hostname === 'localhost' ||
        hostname === '127.0.0.1' ||
        hostname === '0.0.0.0' ||
        hostname.startsWith('192.168.') ||
        hostname.startsWith('10.') ||
        /^172\.(1[6-9]|2[0-9]|3[0-1])\./.test(hostname)
      ) {
        return { valid: false, reason: 'Internal/private IP addresses not allowed' };
      }
      
      // Check for metadata endpoints (cloud SSRF)
      if (hostname.includes('169.254.169.254')) {
        return { valid: false, reason: 'Metadata endpoint access not allowed' };
      }
      
      return { valid: true };
    } catch (error) {
      return { valid: false, reason: 'Invalid URL format' };
    }
  }

  /**
   * Validate hashtag format
   */
  static validateHashtag(hashtag: string): { valid: boolean; reason?: string } {
    if (hashtag.length < 2) {
      return { valid: false, reason: 'Hashtag too short (min 2 characters)' };
    }
    
    if (hashtag.length > 100) {
      return { valid: false, reason: 'Hashtag too long (max 100 characters)' };
    }
    
    // Only allow letters, numbers, underscores
    if (!/^[\p{L}\p{N}_]+$/u.test(hashtag)) {
      return { valid: false, reason: 'Hashtag contains invalid characters' };
    }
    
    // Detect all-numeric hashtags (often spam)
    if (/^\d+$/.test(hashtag)) {
      return { valid: false, reason: 'All-numeric hashtags not allowed' };
    }
    
    return { valid: true };
  }

  /**
   * Validate mention format
   */
  static validateMention(handle: string): { valid: boolean; reason?: string } {
    if (handle.length < 3) {
      return { valid: false, reason: 'Handle too short (min 3 characters)' };
    }
    
    if (handle.length > 30) {
      return { valid: false, reason: 'Handle too long (max 30 characters)' };
    }
    
    // Only allow alphanumeric and underscores
    if (!/^[a-zA-Z0-9_]+$/.test(handle)) {
      return { valid: false, reason: 'Handle contains invalid characters' };
    }
    
    // Must start with letter
    if (!/^[a-zA-Z]/.test(handle)) {
      return { valid: false, reason: 'Handle must start with a letter' };
    }
    
    return { valid: true };
  }

  /**
   * Detect potential spam patterns
   */
  static detectSpamPatterns(text: string): Array<{ type: string; score: number }> {
    const patterns: Array<{ type: string; score: number }> = [];
    
    // Excessive capitalization
    const upperCaseRatio = (text.match(/[A-Z]/g) || []).length / Math.max(text.length, 1);
    if (upperCaseRatio > 0.6 && text.length > 20) {
      patterns.push({ type: 'excessive_caps', score: 0.7 });
    }
    
    // Repeated characters
    const repeatedCharsMatch = text.match(/(.)\1{4,}/g);
    if (repeatedCharsMatch && repeatedCharsMatch.length > 2) {
      patterns.push({ type: 'repeated_chars', score: 0.6 });
    }
    
    // Excessive emojis
    const emojiCount = (text.match(/[\u{1F600}-\u{1F64F}\u{1F300}-\u{1F5FF}\u{1F680}-\u{1F6FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu) || []).length;
    if (emojiCount > 10 && emojiCount / Math.max(text.length, 1) > 0.1) {
      patterns.push({ type: 'excessive_emojis', score: 0.5 });
    }
    
    // Suspicious URL count
    const urlCount = (text.match(/https?:\/\/[^\s]+/g) || []).length;
    if (urlCount > 3) {
      patterns.push({ type: 'multiple_urls', score: 0.8 });
    }
    
    // Common spam keywords
    const spamKeywords = ['click here', 'buy now', 'limited time', 'act now', 'free money', 'earn $$$'];
    const lowerText = text.toLowerCase();
    const keywordMatches = spamKeywords.filter(kw => lowerText.includes(kw)).length;
    if (keywordMatches > 0) {
      patterns.push({ type: 'spam_keywords', score: 0.7 * keywordMatches });
    }
    
    return patterns;
  }

  /**
   * Calculate overall spam score
   */
  static calculateSpamScore(text: string): number {
    const patterns = this.detectSpamPatterns(text);
    if (patterns.length === 0) return 0;
    
    // Combine scores (max of individual scores with diminishing returns)
    const scores = patterns.map(p => p.score).sort((a, b) => b - a);
    let totalScore = scores[0] || 0;
    
    for (let i = 1; i < scores.length; i++) {
      totalScore += scores[i]! * Math.pow(0.5, i);
    }
    
    return Math.min(totalScore, 1.0);
  }

  /**
   * Validate content length based on type
   */
  static validateContentLength(
    content: string,
    type: 'post' | 'comment' | 'bio' | 'display_name'
  ): { valid: boolean; reason?: string } {
    const limits = {
      post: { min: 1, max: 5000 },
      comment: { min: 1, max: 1000 },
      bio: { min: 0, max: 500 },
      display_name: { min: 1, max: 50 },
    };
    
    const limit = limits[type];
    const length = content.trim().length;
    
    if (length < limit.min) {
      return { valid: false, reason: `Content too short (min ${limit.min} characters)` };
    }
    
    if (length > limit.max) {
      return { valid: false, reason: `Content too long (max ${limit.max} characters)` };
    }
    
    return { valid: true };
  }

  /**
   * Validate file upload
   */
  static validateFileUpload(params: {
    filename: string;
    mimeType: string;
    size: number;
    type: 'image' | 'video' | 'document';
  }): { valid: boolean; reason?: string } {
    const { filename, mimeType, size, type } = params;
    
    // Size limits (bytes)
    const sizeLimits = {
      image: 10 * 1024 * 1024, // 10 MB
      video: 500 * 1024 * 1024, // 500 MB
      document: 5 * 1024 * 1024, // 5 MB
    };
    
    if (size > sizeLimits[type]) {
      return { 
        valid: false, 
        reason: `File too large (max ${sizeLimits[type] / (1024 * 1024)}MB for ${type})` 
      };
    }
    
    // MIME type validation
    const allowedMimeTypes = {
      image: ['image/jpeg', 'image/png', 'image/gif', 'image/webp'],
      video: ['video/mp4', 'video/webm', 'video/quicktime'],
      document: ['application/pdf', 'text/plain'],
    };
    
    if (!allowedMimeTypes[type].includes(mimeType)) {
      return { 
        valid: false, 
        reason: `Invalid MIME type: ${mimeType}. Allowed: ${allowedMimeTypes[type].join(', ')}` 
      };
    }
    
    // Filename validation
    if (filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
      return { valid: false, reason: 'Invalid filename (path traversal detected)' };
    }
    
    // Check file extension matches MIME type
    const ext = filename.split('.').pop()?.toLowerCase();
    const mimeTypeToExt: Record<string, string[]> = {
      'image/jpeg': ['jpg', 'jpeg'],
      'image/png': ['png'],
      'image/gif': ['gif'],
      'image/webp': ['webp'],
      'video/mp4': ['mp4'],
      'video/webm': ['webm'],
      'video/quicktime': ['mov'],
      'application/pdf': ['pdf'],
      'text/plain': ['txt'],
    };
    
    const expectedExtensions = mimeTypeToExt[mimeType];
    if (expectedExtensions && !expectedExtensions.includes(ext || '')) {
      return { valid: false, reason: 'File extension does not match MIME type' };
    }
    
    return { valid: true };
  }

  /**
   * Rate limit check for content creation
   * Returns suggested delay in seconds if rate limited
   */
  static checkContentRateLimit(params: {
    recentPostCount: number;
    timeWindowMinutes: number;
    userAccountAgeDays: number;
  }): { limited: boolean; delaySeconds?: number; reason?: string } {
    const { recentPostCount, timeWindowMinutes, userAccountAgeDays } = params;
    
    // Dynamic limits based on account age
    let maxPosts: number;
    if (userAccountAgeDays < 1) {
      maxPosts = 5; // New accounts: 5 posts per hour
    } else if (userAccountAgeDays < 7) {
      maxPosts = 10; // Week-old accounts: 10 posts per hour
    } else {
      maxPosts = 30; // Established accounts: 30 posts per hour
    }
    
    const postsPerHour = (recentPostCount / timeWindowMinutes) * 60;
    
    if (postsPerHour > maxPosts) {
      const delaySeconds = Math.ceil((timeWindowMinutes * 60) / maxPosts);
      return {
        limited: true,
        delaySeconds,
        reason: `Rate limit exceeded: max ${maxPosts} posts per hour`,
      };
    }
    
    return { limited: false };
  }

  /**
   * Validate privacy level transition
   * Some transitions are not allowed
   */
  static canChangePrivacy(
    from: PrivacyLevel,
    to: PrivacyLevel,
    hasExistingShares: boolean
  ): { allowed: boolean; reason?: string } {
    // Can't make content private if it has been shared publicly
    if (from === 'PUBLIC' && to === 'PRIVATE' && hasExistingShares) {
      return {
        allowed: false,
        reason: 'Cannot make publicly shared content private',
      };
    }
    
    // Other transitions are allowed
    return { allowed: true };
  }
}
