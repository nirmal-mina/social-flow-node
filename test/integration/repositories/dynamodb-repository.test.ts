import { describe, it, expect, beforeAll, afterAll } from '@jest/globals';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { PostRepository } from '../../../../src/infrastructure/persistence/dynamodb/post-repository.js';
import { UserRepository } from '../../../../src/infrastructure/persistence/dynamodb/user-repository.js';
import { Post } from '../../../../src/domain/entities/post.js';
import { User } from '../../../../src/domain/entities/user.js';
import { PostType } from '../../../../src/domain/value-objects/post-type.js';
import { PostVisibility } from '../../../../src/domain/value-objects/post-visibility.js';

describe('DynamoDB Repository Integration Tests', () => {
  let dynamoClient: DynamoDBClient;
  let docClient: DynamoDBDocumentClient;
  let postRepository: PostRepository;
  let userRepository: UserRepository;

  beforeAll(async () => {
    // Setup DynamoDB client (use LocalStack for integration tests)
    dynamoClient = new DynamoDBClient({
      endpoint: process.env['DYNAMODB_ENDPOINT'] || 'http://localhost:4566',
      region: 'us-east-1',
      credentials: {
        accessKeyId: 'test',
        secretAccessKey: 'test',
      },
    });

    docClient = DynamoDBDocumentClient.from(dynamoClient);
    postRepository = new PostRepository(docClient);
    userRepository = new UserRepository(docClient);

    // Create tables (or ensure they exist)
    await setupTables();
  });

  afterAll(async () => {
    // Cleanup
    await cleanupTables();
    dynamoClient.destroy();
  });

  describe('UserRepository', () => {
    it('should create and retrieve a user', async () => {
      // Arrange
      const user = new User({
        id: 'test-user-1',
        username: 'integrationtest',
        email: 'integration@test.com',
        displayName: 'Integration Test User',
        bio: 'Testing user repository',
        followerCount: 0,
        followingCount: 0,
        postCount: 0,
        verified: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      // Act
      await userRepository.create(user);
      const retrieved = await userRepository.findById(user.id);

      // Assert
      expect(retrieved).toBeDefined();
      expect(retrieved?.id).toBe(user.id);
      expect(retrieved?.username).toBe(user.username);
      expect(retrieved?.email).toBe(user.email);
    });

    it('should find user by username', async () => {
      // Arrange
      const username = 'uniqueusername123';
      const user = new User({
        id: 'test-user-2',
        username,
        email: 'unique@test.com',
        displayName: 'Unique User',
        followerCount: 0,
        followingCount: 0,
        postCount: 0,
        verified: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      // Act
      await userRepository.create(user);
      const retrieved = await userRepository.findByUsername(username);

      // Assert
      expect(retrieved).toBeDefined();
      expect(retrieved?.username).toBe(username);
    });

    it('should update user correctly', async () => {
      // Arrange
      const user = new User({
        id: 'test-user-3',
        username: 'updatetest',
        email: 'update@test.com',
        displayName: 'Before Update',
        bio: 'Original bio',
        followerCount: 10,
        followingCount: 5,
        postCount: 20,
        verified: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      await userRepository.create(user);

      // Act
      const updates = {
        displayName: 'After Update',
        bio: 'Updated bio',
        verified: true,
      };
      const updated = await userRepository.update(user.id, updates);

      // Assert
      expect(updated.displayName).toBe('After Update');
      expect(updated.bio).toBe('Updated bio');
      expect(updated.verified).toBe(true);
      expect(updated.followerCount).toBe(10); // Should preserve other fields
    });

    it('should increment follower count atomically', async () => {
      // Arrange
      const user = new User({
        id: 'test-user-4',
        username: 'followertest',
        email: 'follower@test.com',
        displayName: 'Follower Test',
        followerCount: 0,
        followingCount: 0,
        postCount: 0,
        verified: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      await userRepository.create(user);

      // Act - Simulate concurrent increments
      await Promise.all([
        userRepository.incrementFollowerCount(user.id),
        userRepository.incrementFollowerCount(user.id),
        userRepository.incrementFollowerCount(user.id),
      ]);

      const updated = await userRepository.findById(user.id);

      // Assert
      expect(updated?.followerCount).toBe(3);
    });
  });

  describe('PostRepository', () => {
    it('should create and retrieve a post', async () => {
      // Arrange
      const post = new Post({
        id: 'test-post-1',
        authorId: 'test-user-1',
        content: 'Integration test post #testing',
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

      // Act
      await postRepository.create(post);
      const retrieved = await postRepository.findById(post.id);

      // Assert
      expect(retrieved).toBeDefined();
      expect(retrieved?.id).toBe(post.id);
      expect(retrieved?.content).toBe(post.content);
      expect(retrieved?.hashtags).toContain('testing');
    });

    it('should find posts by author', async () => {
      // Arrange
      const authorId = 'test-user-5';
      const posts = [
        new Post({
          id: 'post-a',
          authorId,
          content: 'First post',
          type: PostType.TEXT,
          visibility: PostVisibility.PUBLIC,
          hashtags: [],
          mentions: [],
          likesCount: 0,
          commentsCount: 0,
          sharesCount: 0,
          viewsCount: 0,
          createdAt: new Date(),
          updatedAt: new Date(),
        }),
        new Post({
          id: 'post-b',
          authorId,
          content: 'Second post',
          type: PostType.TEXT,
          visibility: PostVisibility.PUBLIC,
          hashtags: [],
          mentions: [],
          likesCount: 0,
          commentsCount: 0,
          sharesCount: 0,
          viewsCount: 0,
          createdAt: new Date(),
          updatedAt: new Date(),
        }),
      ];

      // Act
      await Promise.all(posts.map((p) => postRepository.create(p)));
      const retrieved = await postRepository.findByAuthor(authorId);

      // Assert
      expect(retrieved).toHaveLength(2);
      expect(retrieved.every((p) => p.authorId === authorId)).toBe(true);
    });

    it('should find posts by hashtag', async () => {
      // Arrange
      const hashtag = 'integration';
      const posts = [
        new Post({
          id: 'post-hashtag-1',
          authorId: 'user-1',
          content: 'Post with #integration',
          type: PostType.TEXT,
          visibility: PostVisibility.PUBLIC,
          hashtags: ['integration'],
          mentions: [],
          likesCount: 0,
          commentsCount: 0,
          sharesCount: 0,
          viewsCount: 0,
          createdAt: new Date(),
          updatedAt: new Date(),
        }),
        new Post({
          id: 'post-hashtag-2',
          authorId: 'user-2',
          content: 'Another #integration post',
          type: PostType.TEXT,
          visibility: PostVisibility.PUBLIC,
          hashtags: ['integration'],
          mentions: [],
          likesCount: 0,
          commentsCount: 0,
          sharesCount: 0,
          viewsCount: 0,
          createdAt: new Date(),
          updatedAt: new Date(),
        }),
      ];

      // Act
      await Promise.all(posts.map((p) => postRepository.create(p)));
      const retrieved = await postRepository.findByHashtag(hashtag);

      // Assert
      expect(retrieved.length).toBeGreaterThanOrEqual(2);
      expect(retrieved.every((p) => p.hashtags.includes(hashtag))).toBe(true);
    });

    it('should increment likes count atomically', async () => {
      // Arrange
      const post = new Post({
        id: 'test-post-likes',
        authorId: 'user-1',
        content: 'Post for likes test',
        type: PostType.TEXT,
        visibility: PostVisibility.PUBLIC,
        hashtags: [],
        mentions: [],
        likesCount: 0,
        commentsCount: 0,
        sharesCount: 0,
        viewsCount: 0,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      await postRepository.create(post);

      // Act - Simulate 5 concurrent likes
      await Promise.all(
        Array(5)
          .fill(null)
          .map(() => postRepository.incrementLikes(post.id))
      );

      const updated = await postRepository.findById(post.id);

      // Assert
      expect(updated?.likesCount).toBe(5);
    });

    it('should handle post deletion correctly', async () => {
      // Arrange
      const post = new Post({
        id: 'test-post-delete',
        authorId: 'user-1',
        content: 'Post to delete',
        type: PostType.TEXT,
        visibility: PostVisibility.PUBLIC,
        hashtags: [],
        mentions: [],
        likesCount: 0,
        commentsCount: 0,
        sharesCount: 0,
        viewsCount: 0,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      await postRepository.create(post);

      // Act
      await postRepository.delete(post.id);
      const retrieved = await postRepository.findById(post.id);

      // Assert
      expect(retrieved).toBeNull();
    });
  });

  // Helper functions
  async function setupTables() {
    // Create DynamoDB tables for testing
    // This would use CreateTableCommand from @aws-sdk/client-dynamodb
    // Implementation depends on your table schema
  }

  async function cleanupTables() {
    // Delete all test data
    // This would scan and delete all items created during tests
  }
});
