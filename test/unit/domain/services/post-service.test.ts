import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { PostService } from '../../../../src/domain/services/post-service.js';
import { Post } from '../../../../src/domain/entities/post.js';
import { User } from '../../../../src/domain/entities/user.js';
import type { IPostRepository } from '../../../../src/domain/repositories/post-repository.js';
import type { IUserRepository } from '../../../../src/domain/repositories/user-repository.js';
import type { IMediaService } from '../../../../src/domain/services/media-service.js';
import type { IModerationService } from '../../../../src/domain/services/moderation-service.js';
import { PostType } from '../../../../src/domain/value-objects/post-type.js';
import { PostVisibility } from '../../../../src/domain/value-objects/post-visibility.js';

describe('PostService', () => {
  let postService: PostService;
  let postRepository: jest.Mocked<IPostRepository>;
  let userRepository: jest.Mocked<IUserRepository>;
  let mediaService: jest.Mocked<IMediaService>;
  let moderationService: jest.Mocked<IModerationService>;

  beforeEach(() => {
    // Create mocks
    postRepository = {
      create: jest.fn(),
      findById: jest.fn(),
      findByAuthor: jest.fn(),
      findByHashtag: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      incrementLikes: jest.fn(),
      decrementLikes: jest.fn(),
      incrementComments: jest.fn(),
      decrementComments: jest.fn(),
      incrementShares: jest.fn(),
    } as any;

    userRepository = {
      findById: jest.fn(),
      incrementPostCount: jest.fn(),
      decrementPostCount: jest.fn(),
    } as any;

    mediaService = {
      uploadMedia: jest.fn(),
      processVideo: jest.fn(),
      generateThumbnail: jest.fn(),
    } as any;

    moderationService = {
      moderateContent: jest.fn(),
      detectToxicity: jest.fn(),
      checkProfanity: jest.fn(),
    } as any;

    postService = new PostService(
      postRepository,
      userRepository,
      mediaService,
      moderationService
    );
  });

  describe('createPost', () => {
    it('should create a text post successfully', async () => {
      // Arrange
      const userId = 'user-123';
      const content = 'Hello World! #testing';
      const user = new User({
        id: userId,
        username: 'testuser',
        email: 'test@example.com',
        displayName: 'Test User',
        postCount: 5,
      });

      const mockPost = new Post({
        id: 'post-123',
        authorId: userId,
        content,
        type: PostType.TEXT,
        visibility: PostVisibility.PUBLIC,
        hashtags: ['testing'],
        mentions: [],
        likesCount: 0,
        commentsCount: 0,
        sharesCount: 0,
        viewsCount: 0,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      userRepository.findById.mockResolvedValue(user);
      moderationService.moderateContent.mockResolvedValue({
        approved: true,
        flags: [],
        toxicityScore: 0.1,
      });
      postRepository.create.mockResolvedValue(mockPost);
      userRepository.incrementPostCount.mockResolvedValue(undefined);

      // Act
      const result = await postService.createPost({
        authorId: userId,
        content,
        type: PostType.TEXT,
        visibility: PostVisibility.PUBLIC,
      });

      // Assert
      expect(result).toBeDefined();
      expect(result.content).toBe(content);
      expect(result.authorId).toBe(userId);
      expect(result.hashtags).toContain('testing');
      expect(userRepository.findById).toHaveBeenCalledWith(userId);
      expect(moderationService.moderateContent).toHaveBeenCalledWith(content);
      expect(postRepository.create).toHaveBeenCalled();
      expect(userRepository.incrementPostCount).toHaveBeenCalledWith(userId);
    });

    it('should reject post with inappropriate content', async () => {
      // Arrange
      const userId = 'user-123';
      const content = 'Inappropriate content here';
      const user = new User({
        id: userId,
        username: 'testuser',
        email: 'test@example.com',
        displayName: 'Test User',
        postCount: 5,
      });

      userRepository.findById.mockResolvedValue(user);
      moderationService.moderateContent.mockResolvedValue({
        approved: false,
        flags: ['PROFANITY', 'HATE_SPEECH'],
        toxicityScore: 0.9,
      });

      // Act & Assert
      await expect(
        postService.createPost({
          authorId: userId,
          content,
          type: PostType.TEXT,
          visibility: PostVisibility.PUBLIC,
        })
      ).rejects.toThrow('Content violates community guidelines');

      expect(postRepository.create).not.toHaveBeenCalled();
      expect(userRepository.incrementPostCount).not.toHaveBeenCalled();
    });

    it('should extract hashtags correctly', async () => {
      // Arrange
      const userId = 'user-123';
      const content = 'Post with #multiple #hashtags #social';
      const user = new User({
        id: userId,
        username: 'testuser',
        email: 'test@example.com',
        displayName: 'Test User',
        postCount: 5,
      });

      const mockPost = new Post({
        id: 'post-123',
        authorId: userId,
        content,
        type: PostType.TEXT,
        visibility: PostVisibility.PUBLIC,
        hashtags: ['multiple', 'hashtags', 'social'],
        mentions: [],
        likesCount: 0,
        commentsCount: 0,
        sharesCount: 0,
        viewsCount: 0,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      userRepository.findById.mockResolvedValue(user);
      moderationService.moderateContent.mockResolvedValue({
        approved: true,
        flags: [],
        toxicityScore: 0.1,
      });
      postRepository.create.mockResolvedValue(mockPost);

      // Act
      const result = await postService.createPost({
        authorId: userId,
        content,
        type: PostType.TEXT,
        visibility: PostVisibility.PUBLIC,
      });

      // Assert
      expect(result.hashtags).toEqual(['multiple', 'hashtags', 'social']);
    });

    it('should extract mentions correctly', async () => {
      // Arrange
      const userId = 'user-123';
      const content = 'Hey @john and @jane check this out!';
      const user = new User({
        id: userId,
        username: 'testuser',
        email: 'test@example.com',
        displayName: 'Test User',
        postCount: 5,
      });

      const mockPost = new Post({
        id: 'post-123',
        authorId: userId,
        content,
        type: PostType.TEXT,
        visibility: PostVisibility.PUBLIC,
        hashtags: [],
        mentions: ['john', 'jane'],
        likesCount: 0,
        commentsCount: 0,
        sharesCount: 0,
        viewsCount: 0,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      userRepository.findById.mockResolvedValue(user);
      moderationService.moderateContent.mockResolvedValue({
        approved: true,
        flags: [],
        toxicityScore: 0.1,
      });
      postRepository.create.mockResolvedValue(mockPost);

      // Act
      const result = await postService.createPost({
        authorId: userId,
        content,
        type: PostType.TEXT,
        visibility: PostVisibility.PUBLIC,
      });

      // Assert
      expect(result.mentions).toEqual(['john', 'jane']);
    });
  });

  describe('likePost', () => {
    it('should like a post successfully', async () => {
      // Arrange
      const postId = 'post-123';
      const userId = 'user-123';
      const mockPost = new Post({
        id: postId,
        authorId: 'author-123',
        content: 'Test post',
        type: PostType.TEXT,
        visibility: PostVisibility.PUBLIC,
        hashtags: [],
        mentions: [],
        likesCount: 5,
        commentsCount: 0,
        sharesCount: 0,
        viewsCount: 10,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      postRepository.findById.mockResolvedValue(mockPost);
      postRepository.incrementLikes.mockResolvedValue(undefined);

      // Act
      await postService.likePost(postId, userId);

      // Assert
      expect(postRepository.findById).toHaveBeenCalledWith(postId);
      expect(postRepository.incrementLikes).toHaveBeenCalledWith(postId);
    });

    it('should throw error when post not found', async () => {
      // Arrange
      const postId = 'non-existent';
      const userId = 'user-123';

      postRepository.findById.mockResolvedValue(null);

      // Act & Assert
      await expect(postService.likePost(postId, userId)).rejects.toThrow(
        'Post not found'
      );

      expect(postRepository.incrementLikes).not.toHaveBeenCalled();
    });
  });

  describe('deletePost', () => {
    it('should delete post successfully', async () => {
      // Arrange
      const postId = 'post-123';
      const userId = 'user-123';
      const mockPost = new Post({
        id: postId,
        authorId: userId,
        content: 'Test post',
        type: PostType.TEXT,
        visibility: PostVisibility.PUBLIC,
        hashtags: [],
        mentions: [],
        likesCount: 5,
        commentsCount: 2,
        sharesCount: 1,
        viewsCount: 10,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      postRepository.findById.mockResolvedValue(mockPost);
      postRepository.delete.mockResolvedValue(undefined);
      userRepository.decrementPostCount.mockResolvedValue(undefined);

      // Act
      await postService.deletePost(postId, userId);

      // Assert
      expect(postRepository.findById).toHaveBeenCalledWith(postId);
      expect(postRepository.delete).toHaveBeenCalledWith(postId);
      expect(userRepository.decrementPostCount).toHaveBeenCalledWith(userId);
    });

    it('should throw error when user is not author', async () => {
      // Arrange
      const postId = 'post-123';
      const userId = 'user-123';
      const differentAuthor = 'author-456';
      const mockPost = new Post({
        id: postId,
        authorId: differentAuthor,
        content: 'Test post',
        type: PostType.TEXT,
        visibility: PostVisibility.PUBLIC,
        hashtags: [],
        mentions: [],
        likesCount: 5,
        commentsCount: 2,
        sharesCount: 1,
        viewsCount: 10,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      postRepository.findById.mockResolvedValue(mockPost);

      // Act & Assert
      await expect(postService.deletePost(postId, userId)).rejects.toThrow(
        'Not authorized to delete this post'
      );

      expect(postRepository.delete).not.toHaveBeenCalled();
    });
  });

  describe('getPostsByHashtag', () => {
    it('should return posts with given hashtag', async () => {
      // Arrange
      const hashtag = 'testing';
      const mockPosts = [
        new Post({
          id: 'post-1',
          authorId: 'user-1',
          content: 'Post 1 #testing',
          type: PostType.TEXT,
          visibility: PostVisibility.PUBLIC,
          hashtags: ['testing'],
          mentions: [],
          likesCount: 5,
          commentsCount: 2,
          sharesCount: 1,
          viewsCount: 10,
          createdAt: new Date(),
          updatedAt: new Date(),
        }),
        new Post({
          id: 'post-2',
          authorId: 'user-2',
          content: 'Post 2 #testing',
          type: PostType.TEXT,
          visibility: PostVisibility.PUBLIC,
          hashtags: ['testing'],
          mentions: [],
          likesCount: 3,
          commentsCount: 1,
          sharesCount: 0,
          viewsCount: 8,
          createdAt: new Date(),
          updatedAt: new Date(),
        }),
      ];

      postRepository.findByHashtag.mockResolvedValue(mockPosts);

      // Act
      const result = await postService.getPostsByHashtag(hashtag);

      // Assert
      expect(result).toHaveLength(2);
      expect(result[0].hashtags).toContain('testing');
      expect(result[1].hashtags).toContain('testing');
      expect(postRepository.findByHashtag).toHaveBeenCalledWith(hashtag);
    });
  });
});
