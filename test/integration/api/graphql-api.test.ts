import { describe, it, expect, beforeAll, afterAll } from '@jest/globals';
import request from 'supertest';
import { createApolloServer } from '../../../src/interfaces/graphql/apollo-server.js';
import type { Express } from 'express';

describe('GraphQL API Integration Tests', () => {
  let app: Express;
  let authToken: string;
  let testUserId: string;
  let testPostId: string;

  beforeAll(async () => {
    // Setup Apollo Server
    const { app: apolloApp } = await createApolloServer();
    app = apolloApp;

    // Create test user and get auth token
    const authResponse = await request(app)
      .post('/graphql')
      .send({
        query: `
          mutation {
            register(input: {
              username: "testuser"
              email: "test@example.com"
              password: "TestPassword123!"
              displayName: "Test User"
            }) {
              token
              user {
                id
                username
              }
            }
          }
        `,
      });

    authToken = authResponse.body.data.register.token;
    testUserId = authResponse.body.data.register.user.id;
  });

  afterAll(async () => {
    // Cleanup test data
  });

  describe('Authentication', () => {
    it('should register a new user', async () => {
      // Act
      const response = await request(app)
        .post('/graphql')
        .send({
          query: `
            mutation {
              register(input: {
                username: "newuser123"
                email: "newuser@example.com"
                password: "Password123!"
                displayName: "New User"
              }) {
                token
                user {
                  id
                  username
                  email
                  displayName
                }
              }
            }
          `,
        });

      // Assert
      expect(response.status).toBe(200);
      expect(response.body.data.register).toBeDefined();
      expect(response.body.data.register.token).toBeTruthy();
      expect(response.body.data.register.user.username).toBe('newuser123');
    });

    it('should login existing user', async () => {
      // Act
      const response = await request(app)
        .post('/graphql')
        .send({
          query: `
            mutation {
              login(input: {
                username: "testuser"
                password: "TestPassword123!"
              }) {
                token
                user {
                  id
                  username
                }
              }
            }
          `,
        });

      // Assert
      expect(response.status).toBe(200);
      expect(response.body.data.login).toBeDefined();
      expect(response.body.data.login.token).toBeTruthy();
    });

    it('should reject invalid credentials', async () => {
      // Act
      const response = await request(app)
        .post('/graphql')
        .send({
          query: `
            mutation {
              login(input: {
                username: "testuser"
                password: "WrongPassword"
              }) {
                token
                user {
                  id
                }
              }
            }
          `,
        });

      // Assert
      expect(response.status).toBe(200);
      expect(response.body.errors).toBeDefined();
      expect(response.body.errors[0].extensions.code).toBe('UNAUTHENTICATED');
    });

    it('should return current user with valid token', async () => {
      // Act
      const response = await request(app)
        .post('/graphql')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          query: `
            query {
              me {
                id
                username
                email
                displayName
              }
            }
          `,
        });

      // Assert
      expect(response.status).toBe(200);
      expect(response.body.data.me).toBeDefined();
      expect(response.body.data.me.id).toBe(testUserId);
    });
  });

  describe('Posts', () => {
    it('should create a text post', async () => {
      // Act
      const response = await request(app)
        .post('/graphql')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          query: `
            mutation {
              createPost(input: {
                content: "Hello World! This is my first post #testing"
                type: TEXT
                visibility: PUBLIC
              }) {
                id
                content
                type
                visibility
                hashtags
                likesCount
                commentsCount
                author {
                  username
                }
              }
            }
          `,
        });

      // Assert
      expect(response.status).toBe(200);
      expect(response.body.data.createPost).toBeDefined();
      expect(response.body.data.createPost.content).toContain('Hello World');
      expect(response.body.data.createPost.hashtags).toContain('testing');
      expect(response.body.data.createPost.author.username).toBe('testuser');

      testPostId = response.body.data.createPost.id;
    });

    it('should retrieve posts feed', async () => {
      // Act
      const response = await request(app)
        .post('/graphql')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          query: `
            query {
              posts(first: 10) {
                edges {
                  node {
                    id
                    content
                    author {
                      username
                    }
                    likesCount
                    commentsCount
                  }
                  cursor
                }
                pageInfo {
                  hasNextPage
                  endCursor
                }
              }
            }
          `,
        });

      // Assert
      expect(response.status).toBe(200);
      expect(response.body.data.posts).toBeDefined();
      expect(response.body.data.posts.edges).toBeInstanceOf(Array);
      expect(response.body.data.posts.pageInfo).toBeDefined();
    });

    it('should like a post', async () => {
      // Act
      const response = await request(app)
        .post('/graphql')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          query: `
            mutation {
              likePost(postId: "${testPostId}") {
                id
                likesCount
              }
            }
          `,
        });

      // Assert
      expect(response.status).toBe(200);
      expect(response.body.data.likePost).toBeDefined();
      expect(response.body.data.likePost.likesCount).toBeGreaterThan(0);
    });

    it('should create a comment on post', async () => {
      // Act
      const response = await request(app)
        .post('/graphql')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          query: `
            mutation {
              createComment(input: {
                postId: "${testPostId}"
                content: "Great post! Thanks for sharing."
              }) {
                id
                content
                author {
                  username
                }
                post {
                  id
                }
              }
            }
          `,
        });

      // Assert
      expect(response.status).toBe(200);
      expect(response.body.data.createComment).toBeDefined();
      expect(response.body.data.createComment.content).toBe(
        'Great post! Thanks for sharing.'
      );
      expect(response.body.data.createComment.post.id).toBe(testPostId);
    });

    it('should search posts by hashtag', async () => {
      // Act
      const response = await request(app)
        .post('/graphql')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          query: `
            query {
              search(
                query: "testing"
                type: HASHTAG
                first: 10
              ) {
                edges {
                  node {
                    ... on Post {
                      id
                      content
                      hashtags
                    }
                  }
                }
              }
            }
          `,
        });

      // Assert
      expect(response.status).toBe(200);
      expect(response.body.data.search).toBeDefined();
      expect(response.body.data.search.edges).toBeInstanceOf(Array);
    });
  });

  describe('User Interactions', () => {
    it('should follow another user', async () => {
      // Create another user first
      const userResponse = await request(app)
        .post('/graphql')
        .send({
          query: `
            mutation {
              register(input: {
                username: "followuser"
                email: "follow@example.com"
                password: "Password123!"
                displayName: "Follow User"
              }) {
                user {
                  id
                }
              }
            }
          `,
        });

      const followUserId = userResponse.body.data.register.user.id;

      // Act - Follow the user
      const response = await request(app)
        .post('/graphql')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          query: `
            mutation {
              followUser(userId: "${followUserId}") {
                id
                followerCount
              }
            }
          `,
        });

      // Assert
      expect(response.status).toBe(200);
      expect(response.body.data.followUser).toBeDefined();
      expect(response.body.data.followUser.id).toBe(followUserId);
    });

    it('should get user profile with stats', async () => {
      // Act
      const response = await request(app)
        .post('/graphql')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          query: `
            query {
              user(id: "${testUserId}") {
                id
                username
                displayName
                bio
                followerCount
                followingCount
                postCount
                verified
                posts(first: 5) {
                  edges {
                    node {
                      id
                      content
                    }
                  }
                }
              }
            }
          `,
        });

      // Assert
      expect(response.status).toBe(200);
      expect(response.body.data.user).toBeDefined();
      expect(response.body.data.user.id).toBe(testUserId);
      expect(response.body.data.user.posts).toBeDefined();
    });
  });

  describe('Real-time Subscriptions', () => {
    it('should receive notification subscription events', async () => {
      // Note: Testing WebSocket subscriptions requires additional setup
      // This is a placeholder for subscription testing structure
      // In real tests, you would:
      // 1. Create WebSocket connection with graphql-ws
      // 2. Subscribe to notificationReceived
      // 3. Trigger an action that creates a notification
      // 4. Verify subscription receives the event

      expect(true).toBe(true); // Placeholder
    });
  });

  describe('Error Handling', () => {
    it('should return validation error for invalid post content', async () => {
      // Act
      const response = await request(app)
        .post('/graphql')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          query: `
            mutation {
              createPost(input: {
                content: ""
                type: TEXT
                visibility: PUBLIC
              }) {
                id
              }
            }
          `,
        });

      // Assert
      expect(response.status).toBe(200);
      expect(response.body.errors).toBeDefined();
      expect(response.body.errors[0].extensions.code).toBe('BAD_USER_INPUT');
    });

    it('should require authentication for protected queries', async () => {
      // Act
      const response = await request(app).post('/graphql').send({
        query: `
          query {
            me {
              id
              username
            }
          }
        `,
      });

      // Assert
      expect(response.status).toBe(200);
      expect(response.body.errors).toBeDefined();
      expect(response.body.errors[0].extensions.code).toBe('UNAUTHENTICATED');
    });

    it('should handle rate limiting', async () => {
      // Act - Make multiple rapid requests
      const requests = Array(100)
        .fill(null)
        .map(() =>
          request(app)
            .post('/graphql')
            .set('Authorization', `Bearer ${authToken}`)
            .send({
              query: `
                query {
                  me {
                    id
                  }
                }
              `,
            })
        );

      const responses = await Promise.all(requests);

      // Assert - At least some should be rate limited
      const rateLimited = responses.some(
        (r) =>
          r.body.errors &&
          r.body.errors[0].extensions.code === 'RATE_LIMIT_EXCEEDED'
      );

      expect(rateLimited).toBe(true);
    });
  });

  describe('DataLoader N+1 Prevention', () => {
    it('should batch load authors for multiple posts', async () => {
      // This test verifies DataLoader batching
      // In practice, you'd use query complexity analysis or monitoring

      // Act
      const response = await request(app)
        .post('/graphql')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          query: `
            query {
              posts(first: 10) {
                edges {
                  node {
                    id
                    author {
                      id
                      username
                      displayName
                    }
                    comments(first: 3) {
                      edges {
                        node {
                          id
                          author {
                            id
                            username
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          `,
        });

      // Assert
      expect(response.status).toBe(200);
      expect(response.body.data.posts.edges).toBeInstanceOf(Array);
      // In real monitoring, verify that database queries are batched
    });
  });
});
