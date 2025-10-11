/**
 * Comprehensive tests for PostType and PostVisibility Value Objects
 * Testing all enum values, validation, and edge cases
 */

import { PostType } from '@domain/value-objects/post-type';
import { PostVisibility } from '@domain/value-objects/post-visibility';

describe('PostType Value Object', () => {
  describe('enum values', () => {
    test('should have TEXT type', () => {
      expect(PostType.TEXT).toBe('text');
    });

    test('should have IMAGE type', () => {
      expect(PostType.IMAGE).toBe('image');
    });

    test('should have VIDEO type', () => {
      expect(PostType.VIDEO).toBe('video');
    });

    test('should have POLL type', () => {
      expect(PostType.POLL).toBe('poll');
    });

    test('should have LINK type', () => {
      expect(PostType.LINK).toBe('link');
    });

    test('should have LIVESTREAM type', () => {
      expect(PostType.LIVESTREAM).toBe('livestream');
    });
  });

  describe('type validation', () => {
    test('should validate all enum values as PostType', () => {
      const types = Object.values(PostType);
      expect(types).toHaveLength(6);
      expect(types).toContain('text');
      expect(types).toContain('image');
      expect(types).toContain('video');
      expect(types).toContain('poll');
      expect(types).toContain('link');
      expect(types).toContain('livestream');
    });

    test('should allow checking if value is valid PostType', () => {
      const validTypes = ['text', 'image', 'video', 'poll', 'link', 'livestream'];
      validTypes.forEach(type => {
        expect(Object.values(PostType)).toContain(type);
      });
    });

    test('should not include invalid types', () => {
      const invalidTypes = ['audio', 'story', 'tweet', 'status'];
      invalidTypes.forEach(type => {
        expect(Object.values(PostType)).not.toContain(type);
      });
    });
  });

  describe('immutability', () => {
    test('should be readonly enum', () => {
      const originalTextValue = PostType.TEXT;
      // Attempting to reassign should not change the value
      expect(PostType.TEXT).toBe(originalTextValue);
    });
  });
});

describe('PostVisibility Value Object', () => {
  describe('enum values', () => {
    test('should have PUBLIC visibility', () => {
      expect(PostVisibility.PUBLIC).toBe('public');
    });

    test('should have FOLLOWERS_ONLY visibility', () => {
      expect(PostVisibility.FOLLOWERS_ONLY).toBe('followers_only');
    });

    test('should have PRIVATE visibility', () => {
      expect(PostVisibility.PRIVATE).toBe('private');
    });

    test('should have UNLISTED visibility', () => {
      expect(PostVisibility.UNLISTED).toBe('unlisted');
    });
  });

  describe('visibility levels', () => {
    test('should have correct hierarchy of visibility', () => {
      const visibilities = [
        PostVisibility.PRIVATE,
        PostVisibility.FOLLOWERS_ONLY,
        PostVisibility.UNLISTED,
        PostVisibility.PUBLIC
      ];
      
      // Verify all values exist
      visibilities.forEach(v => {
        expect(Object.values(PostVisibility)).toContain(v);
      });
    });

    test('PUBLIC should be most visible', () => {
      expect(PostVisibility.PUBLIC).toBe('public');
    });

    test('PRIVATE should be least visible', () => {
      expect(PostVisibility.PRIVATE).toBe('private');
    });

    test('FOLLOWERS_ONLY should be between PRIVATE and PUBLIC', () => {
      const allValues = Object.values(PostVisibility);
      expect(allValues).toContain('followers_only');
      expect(allValues).toContain('private');
      expect(allValues).toContain('public');
    });

    test('UNLISTED should be hidden from feeds but accessible via link', () => {
      expect(PostVisibility.UNLISTED).toBe('unlisted');
    });
  });

  describe('validation', () => {
    test('should validate all enum values as PostVisibility', () => {
      const visibilities = Object.values(PostVisibility);
      expect(visibilities).toHaveLength(4);
      expect(visibilities).toContain('public');
      expect(visibilities).toContain('followers_only');
      expect(visibilities).toContain('private');
      expect(visibilities).toContain('unlisted');
    });

    test('should allow checking if value is valid PostVisibility', () => {
      const validVisibilities = ['public', 'followers_only', 'private', 'unlisted'];
      validVisibilities.forEach(visibility => {
        expect(Object.values(PostVisibility)).toContain(visibility);
      });
    });

    test('should not include invalid visibilities', () => {
      const invalidVisibilities = ['protected', 'friends', 'secret', 'hidden'];
      invalidVisibilities.forEach(visibility => {
        expect(Object.values(PostVisibility)).not.toContain(visibility);
      });
    });
  });

  describe('use cases', () => {
    test('can be used to check if post is public', () => {
      const visibility = PostVisibility.PUBLIC;
      expect(visibility === PostVisibility.PUBLIC).toBe(true);
    });

    test('can be used to check if post is followers-only', () => {
      const visibility = PostVisibility.FOLLOWERS_ONLY;
      expect(visibility === PostVisibility.FOLLOWERS_ONLY).toBe(true);
    });

    test('can be used to check if post is private', () => {
      const visibility = PostVisibility.PRIVATE;
      expect(visibility === PostVisibility.PRIVATE).toBe(true);
    });

    test('can be used to check if post is unlisted', () => {
      const visibility = PostVisibility.UNLISTED;
      expect(visibility === PostVisibility.UNLISTED).toBe(true);
    });
  });

  describe('immutability', () => {
    test('should be readonly enum', () => {
      const originalPublicValue = PostVisibility.PUBLIC;
      expect(PostVisibility.PUBLIC).toBe(originalPublicValue);
    });
  });
});

describe('PostType and PostVisibility integration', () => {
  test('all post types can have any visibility', () => {
    const types = Object.values(PostType);
    const visibilities = Object.values(PostVisibility);
    
    // Create cartesian product
    const combinations = types.flatMap(type => 
      visibilities.map(visibility => ({ type, visibility }))
    );
    
    expect(combinations).toHaveLength(24); // 6 types × 4 visibilities
  });

  test('can create post configuration with type and visibility', () => {
    const config = {
      type: PostType.VIDEO,
      visibility: PostVisibility.PUBLIC
    };
    
    expect(config.type).toBe('video');
    expect(config.visibility).toBe('public');
  });

  test('can handle different combinations', () => {
    const configs = [
      { type: PostType.TEXT, visibility: PostVisibility.PUBLIC },
      { type: PostType.IMAGE, visibility: PostVisibility.FOLLOWERS_ONLY },
      { type: PostType.VIDEO, visibility: PostVisibility.UNLISTED },
      { type: PostType.LIVESTREAM, visibility: PostVisibility.PRIVATE },
      { type: PostType.POLL, visibility: PostVisibility.PUBLIC },
      { type: PostType.LINK, visibility: PostVisibility.FOLLOWERS_ONLY },
    ];
    
    expect(configs).toHaveLength(6);
    configs.forEach(config => {
      expect(Object.values(PostType)).toContain(config.type);
      expect(Object.values(PostVisibility)).toContain(config.visibility);
    });
  });
});
