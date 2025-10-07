import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { UserService } from '../../../../src/domain/services/user-service.js';
import { User } from '../../../../src/domain/entities/user.js';
import type { IUserRepository } from '../../../../src/domain/repositories/user-repository.js';
import type { IFollowRepository } from '../../../../src/domain/repositories/follow-repository.js';

describe('UserService', () => {
  let userService: UserService;
  let userRepository: jest.Mocked<IUserRepository>;
  let followRepository: jest.Mocked<IFollowRepository>;

  beforeEach(() => {
    userRepository = {
      create: jest.fn(),
      findById: jest.fn(),
      findByUsername: jest.fn(),
      findByEmail: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      search: jest.fn(),
      incrementFollowerCount: jest.fn(),
      decrementFollowerCount: jest.fn(),
      incrementFollowingCount: jest.fn(),
      decrementFollowingCount: jest.fn(),
    } as any;

    followRepository = {
      create: jest.fn(),
      delete: jest.fn(),
      isFollowing: jest.fn(),
      getFollowers: jest.fn(),
      getFollowing: jest.fn(),
      getFollowerCount: jest.fn(),
      getFollowingCount: jest.fn(),
    } as any;

    userService = new UserService(userRepository, followRepository);
  });

  describe('createUser', () => {
    it('should create a new user successfully', async () => {
      // Arrange
      const userData = {
        username: 'testuser',
        email: 'test@example.com',
        displayName: 'Test User',
        bio: 'Test bio',
      };

      const mockUser = new User({
        id: 'user-123',
        ...userData,
        followerCount: 0,
        followingCount: 0,
        postCount: 0,
        verified: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      userRepository.findByUsername.mockResolvedValue(null);
      userRepository.findByEmail.mockResolvedValue(null);
      userRepository.create.mockResolvedValue(mockUser);

      // Act
      const result = await userService.createUser(userData);

      // Assert
      expect(result).toBeDefined();
      expect(result.username).toBe(userData.username);
      expect(result.email).toBe(userData.email);
      expect(userRepository.findByUsername).toHaveBeenCalledWith(
        userData.username
      );
      expect(userRepository.findByEmail).toHaveBeenCalledWith(userData.email);
      expect(userRepository.create).toHaveBeenCalled();
    });

    it('should throw error when username already exists', async () => {
      // Arrange
      const userData = {
        username: 'existinguser',
        email: 'new@example.com',
        displayName: 'New User',
      };

      const existingUser = new User({
        id: 'user-456',
        username: 'existinguser',
        email: 'existing@example.com',
        displayName: 'Existing User',
        followerCount: 10,
        followingCount: 5,
        postCount: 20,
        verified: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      userRepository.findByUsername.mockResolvedValue(existingUser);

      // Act & Assert
      await expect(userService.createUser(userData)).rejects.toThrow(
        'Username already exists'
      );

      expect(userRepository.create).not.toHaveBeenCalled();
    });

    it('should throw error when email already exists', async () => {
      // Arrange
      const userData = {
        username: 'newuser',
        email: 'existing@example.com',
        displayName: 'New User',
      };

      const existingUser = new User({
        id: 'user-456',
        username: 'existinguser',
        email: 'existing@example.com',
        displayName: 'Existing User',
        followerCount: 10,
        followingCount: 5,
        postCount: 20,
        verified: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      userRepository.findByUsername.mockResolvedValue(null);
      userRepository.findByEmail.mockResolvedValue(existingUser);

      // Act & Assert
      await expect(userService.createUser(userData)).rejects.toThrow(
        'Email already exists'
      );

      expect(userRepository.create).not.toHaveBeenCalled();
    });

    it('should validate username format', async () => {
      // Arrange
      const invalidUsernames = [
        'ab', // too short
        'a'.repeat(31), // too long
        'user@name', // invalid characters
        'user name', // spaces
        '123user', // starts with number
      ];

      // Act & Assert
      for (const username of invalidUsernames) {
        await expect(
          userService.createUser({
            username,
            email: 'test@example.com',
            displayName: 'Test User',
          })
        ).rejects.toThrow('Invalid username format');
      }
    });
  });

  describe('updateUser', () => {
    it('should update user successfully', async () => {
      // Arrange
      const userId = 'user-123';
      const updates = {
        displayName: 'Updated Name',
        bio: 'Updated bio',
      };

      const existingUser = new User({
        id: userId,
        username: 'testuser',
        email: 'test@example.com',
        displayName: 'Test User',
        bio: 'Original bio',
        followerCount: 10,
        followingCount: 5,
        postCount: 20,
        verified: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const updatedUser = new User({
        ...existingUser,
        ...updates,
        updatedAt: new Date(),
      });

      userRepository.findById.mockResolvedValue(existingUser);
      userRepository.update.mockResolvedValue(updatedUser);

      // Act
      const result = await userService.updateUser(userId, updates);

      // Assert
      expect(result.displayName).toBe(updates.displayName);
      expect(result.bio).toBe(updates.bio);
      expect(userRepository.findById).toHaveBeenCalledWith(userId);
      expect(userRepository.update).toHaveBeenCalledWith(userId, updates);
    });

    it('should throw error when user not found', async () => {
      // Arrange
      const userId = 'non-existent';
      const updates = { displayName: 'Updated Name' };

      userRepository.findById.mockResolvedValue(null);

      // Act & Assert
      await expect(userService.updateUser(userId, updates)).rejects.toThrow(
        'User not found'
      );

      expect(userRepository.update).not.toHaveBeenCalled();
    });
  });

  describe('getUserProfile', () => {
    it('should return user profile with follower stats', async () => {
      // Arrange
      const userId = 'user-123';
      const mockUser = new User({
        id: userId,
        username: 'testuser',
        email: 'test@example.com',
        displayName: 'Test User',
        bio: 'Test bio',
        followerCount: 100,
        followingCount: 50,
        postCount: 200,
        verified: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      userRepository.findById.mockResolvedValue(mockUser);

      // Act
      const result = await userService.getUserProfile(userId);

      // Assert
      expect(result).toBeDefined();
      expect(result.id).toBe(userId);
      expect(result.followerCount).toBe(100);
      expect(result.followingCount).toBe(50);
      expect(result.postCount).toBe(200);
      expect(result.verified).toBe(true);
    });

    it('should throw error when user not found', async () => {
      // Arrange
      const userId = 'non-existent';

      userRepository.findById.mockResolvedValue(null);

      // Act & Assert
      await expect(userService.getUserProfile(userId)).rejects.toThrow(
        'User not found'
      );
    });
  });

  describe('searchUsers', () => {
    it('should search users by query', async () => {
      // Arrange
      const query = 'test';
      const mockUsers = [
        new User({
          id: 'user-1',
          username: 'testuser1',
          email: 'test1@example.com',
          displayName: 'Test User 1',
          followerCount: 50,
          followingCount: 30,
          postCount: 100,
          verified: false,
          createdAt: new Date(),
          updatedAt: new Date(),
        }),
        new User({
          id: 'user-2',
          username: 'testuser2',
          email: 'test2@example.com',
          displayName: 'Test User 2',
          followerCount: 80,
          followingCount: 40,
          postCount: 150,
          verified: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        }),
      ];

      userRepository.search.mockResolvedValue(mockUsers);

      // Act
      const result = await userService.searchUsers(query);

      // Assert
      expect(result).toHaveLength(2);
      expect(result[0].username).toContain('test');
      expect(result[1].username).toContain('test');
      expect(userRepository.search).toHaveBeenCalledWith(query);
    });

    it('should return empty array when no users found', async () => {
      // Arrange
      const query = 'nonexistent';

      userRepository.search.mockResolvedValue([]);

      // Act
      const result = await userService.searchUsers(query);

      // Assert
      expect(result).toHaveLength(0);
    });
  });

  describe('verifyUser', () => {
    it('should verify user successfully', async () => {
      // Arrange
      const userId = 'user-123';
      const user = new User({
        id: userId,
        username: 'testuser',
        email: 'test@example.com',
        displayName: 'Test User',
        followerCount: 1000,
        followingCount: 100,
        postCount: 500,
        verified: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const verifiedUser = new User({
        ...user,
        verified: true,
        updatedAt: new Date(),
      });

      userRepository.findById.mockResolvedValue(user);
      userRepository.update.mockResolvedValue(verifiedUser);

      // Act
      const result = await userService.verifyUser(userId);

      // Assert
      expect(result.verified).toBe(true);
      expect(userRepository.update).toHaveBeenCalledWith(userId, {
        verified: true,
      });
    });
  });
});
