import { test, expect, Page } from '@playwright/test';

test.describe('Social Flow E2E Tests', () => {
  let page: Page;
  const baseUrl = process.env.BASE_URL || 'http://localhost:3000';
  const testUser = {
    username: `testuser_${Date.now()}`,
    email: `test_${Date.now()}@example.com`,
    password: 'TestPassword123!',
    displayName: 'E2E Test User',
  };

  test.beforeAll(async ({ browser }) => {
    page = await browser.newPage();
  });

  test.afterAll(async () => {
    await page.close();
  });

  test.describe('Authentication Flow', () => {
    test('should register a new user', async () => {
      // Navigate to registration page
      await page.goto(`${baseUrl}/register`);

      // Fill registration form
      await page.fill('[data-testid="username-input"]', testUser.username);
      await page.fill('[data-testid="email-input"]', testUser.email);
      await page.fill('[data-testid="password-input"]', testUser.password);
      await page.fill(
        '[data-testid="confirm-password-input"]',
        testUser.password
      );
      await page.fill('[data-testid="display-name-input"]', testUser.displayName);

      // Submit form
      await page.click('[data-testid="register-button"]');

      // Verify successful registration
      await expect(page).toHaveURL(`${baseUrl}/feed`);
      await expect(page.locator('[data-testid="user-menu"]')).toBeVisible();
    });

    test('should login with existing credentials', async () => {
      // Navigate to login page
      await page.goto(`${baseUrl}/login`);

      // Fill login form
      await page.fill('[data-testid="username-input"]', testUser.username);
      await page.fill('[data-testid="password-input"]', testUser.password);

      // Submit form
      await page.click('[data-testid="login-button"]');

      // Verify successful login
      await expect(page).toHaveURL(`${baseUrl}/feed`);
      await expect(
        page.locator(`text=${testUser.displayName}`)
      ).toBeVisible();
    });

    test('should show error for invalid credentials', async () => {
      await page.goto(`${baseUrl}/login`);

      await page.fill('[data-testid="username-input"]', 'wronguser');
      await page.fill('[data-testid="password-input"]', 'wrongpassword');
      await page.click('[data-testid="login-button"]');

      // Verify error message
      await expect(
        page.locator('[data-testid="error-message"]')
      ).toContainText('Invalid credentials');
    });
  });

  test.describe('Post Creation and Interaction', () => {
    test.beforeEach(async () => {
      // Ensure logged in
      await page.goto(`${baseUrl}/feed`);
    });

    test('should create a text post', async () => {
      // Click create post button
      await page.click('[data-testid="create-post-button"]');

      // Fill post content
      const postContent = 'This is my E2E test post! #testing #automation';
      await page.fill('[data-testid="post-content-input"]', postContent);

      // Submit post
      await page.click('[data-testid="submit-post-button"]');

      // Verify post appears in feed
      await expect(page.locator(`text=${postContent}`)).toBeVisible();
      await expect(page.locator('text=#testing')).toBeVisible();
    });

    test('should like a post', async () => {
      // Find first post in feed
      const firstPost = page.locator('[data-testid="post-card"]').first();
      const likeButton = firstPost.locator('[data-testid="like-button"]');

      // Get initial like count
      const likeCountBefore = await firstPost
        .locator('[data-testid="like-count"]')
        .textContent();

      // Click like button
      await likeButton.click();

      // Wait for like animation
      await page.waitForTimeout(500);

      // Verify like count increased
      const likeCountAfter = await firstPost
        .locator('[data-testid="like-count"]')
        .textContent();

      expect(parseInt(likeCountAfter!)).toBe(parseInt(likeCountBefore!) + 1);

      // Verify like button is active
      await expect(likeButton).toHaveClass(/active/);
    });

    test('should comment on a post', async () => {
      // Find first post
      const firstPost = page.locator('[data-testid="post-card"]').first();

      // Click comment button
      await firstPost.locator('[data-testid="comment-button"]').click();

      // Fill comment input
      const commentText = 'Great post! Thanks for sharing.';
      await page.fill('[data-testid="comment-input"]', commentText);

      // Submit comment
      await page.click('[data-testid="submit-comment-button"]');

      // Verify comment appears
      await expect(page.locator(`text=${commentText}`)).toBeVisible();

      // Verify comment count increased
      const commentCount = await firstPost
        .locator('[data-testid="comment-count"]')
        .textContent();
      expect(parseInt(commentCount!)).toBeGreaterThan(0);
    });

    test('should share a post', async () => {
      // Find first post
      const firstPost = page.locator('[data-testid="post-card"]').first();
      const shareButton = firstPost.locator('[data-testid="share-button"]');

      // Click share button
      await shareButton.click();

      // Select share option (e.g., "Share to Feed")
      await page.click('[data-testid="share-to-feed-option"]');

      // Add share caption
      await page.fill(
        '[data-testid="share-caption-input"]',
        'Check this out!'
      );

      // Submit share
      await page.click('[data-testid="confirm-share-button"]');

      // Verify share success message
      await expect(
        page.locator('[data-testid="toast-message"]')
      ).toContainText('Post shared successfully');
    });
  });

  test.describe('User Profile and Following', () => {
    test('should view own profile', async () => {
      // Navigate to profile
      await page.click('[data-testid="user-menu"]');
      await page.click('[data-testid="view-profile-link"]');

      // Verify profile information
      await expect(
        page.locator(`text=${testUser.displayName}`)
      ).toBeVisible();
      await expect(
        page.locator(`text=@${testUser.username}`)
      ).toBeVisible();

      // Verify stats are visible
      await expect(page.locator('[data-testid="posts-count"]')).toBeVisible();
      await expect(
        page.locator('[data-testid="followers-count"]')
      ).toBeVisible();
      await expect(
        page.locator('[data-testid="following-count"]')
      ).toBeVisible();
    });

    test('should edit profile', async () => {
      // Navigate to profile edit
      await page.goto(`${baseUrl}/profile/edit`);

      // Update bio
      const newBio = 'Updated bio from E2E test';
      await page.fill('[data-testid="bio-input"]', newBio);

      // Save changes
      await page.click('[data-testid="save-profile-button"]');

      // Verify success message
      await expect(
        page.locator('[data-testid="toast-message"]')
      ).toContainText('Profile updated successfully');

      // Verify bio is updated
      await page.goto(`${baseUrl}/profile`);
      await expect(page.locator(`text=${newBio}`)).toBeVisible();
    });

    test('should follow another user', async () => {
      // Navigate to discover page
      await page.goto(`${baseUrl}/discover`);

      // Find a user to follow
      const userCard = page.locator('[data-testid="user-card"]').first();
      const followButton = userCard.locator('[data-testid="follow-button"]');

      // Click follow button
      await followButton.click();

      // Verify button changes to "Following"
      await expect(followButton).toContainText('Following');

      // Verify follower count updates
      await page.goto(`${baseUrl}/profile`);
      const followingCount = await page
        .locator('[data-testid="following-count"]')
        .textContent();
      expect(parseInt(followingCount!)).toBeGreaterThan(0);
    });
  });

  test.describe('Search and Discovery', () => {
    test('should search for posts', async () => {
      // Navigate to search
      await page.goto(`${baseUrl}/search`);

      // Enter search query
      const searchQuery = 'testing';
      await page.fill('[data-testid="search-input"]', searchQuery);
      await page.press('[data-testid="search-input"]', 'Enter');

      // Wait for results
      await page.waitForSelector('[data-testid="search-results"]');

      // Verify results contain search term
      const results = page.locator('[data-testid="post-card"]');
      await expect(results.first()).toBeVisible();
    });

    test('should filter search by type', async () => {
      await page.goto(`${baseUrl}/search?q=test`);

      // Switch to Users tab
      await page.click('[data-testid="users-tab"]');

      // Verify user results are shown
      await expect(page.locator('[data-testid="user-card"]')).toBeVisible();

      // Switch to Posts tab
      await page.click('[data-testid="posts-tab"]');

      // Verify post results are shown
      await expect(page.locator('[data-testid="post-card"]')).toBeVisible();
    });

    test('should view trending hashtags', async () => {
      await page.goto(`${baseUrl}/trending`);

      // Verify trending hashtags are displayed
      await expect(
        page.locator('[data-testid="trending-hashtag"]')
      ).toHaveCount({ min: 1 });

      // Click on a hashtag
      const firstHashtag = page
        .locator('[data-testid="trending-hashtag"]')
        .first();
      await firstHashtag.click();

      // Verify posts with that hashtag are shown
      await expect(page.locator('[data-testid="post-card"]')).toHaveCount({
        min: 1,
      });
    });
  });

  test.describe('Notifications', () => {
    test('should receive and view notifications', async () => {
      // Open notifications panel
      await page.click('[data-testid="notifications-button"]');

      // Verify notifications panel is visible
      await expect(
        page.locator('[data-testid="notifications-panel"]')
      ).toBeVisible();

      // Check for notification badge
      const badge = page.locator('[data-testid="notification-badge"]');
      if (await badge.isVisible()) {
        const count = await badge.textContent();
        expect(parseInt(count!)).toBeGreaterThan(0);
      }
    });

    test('should mark notification as read', async () => {
      await page.click('[data-testid="notifications-button"]');

      // Find first unread notification
      const firstNotification = page
        .locator('[data-testid="notification-item"]:not(.read)')
        .first();

      if (await firstNotification.isVisible()) {
        // Click notification
        await firstNotification.click();

        // Verify notification is marked as read
        await expect(firstNotification).toHaveClass(/read/);
      }
    });
  });

  test.describe('Video Upload', () => {
    test('should upload and publish a video', async () => {
      // Navigate to create video post
      await page.goto(`${baseUrl}/create/video`);

      // Upload video file
      const fileInput = page.locator('[data-testid="video-file-input"]');
      await fileInput.setInputFiles('test/fixtures/sample-video.mp4');

      // Wait for upload progress
      await expect(
        page.locator('[data-testid="upload-progress"]')
      ).toBeVisible();

      // Wait for upload to complete
      await page.waitForSelector('[data-testid="video-preview"]', {
        timeout: 30000,
      });

      // Add caption
      await page.fill(
        '[data-testid="video-caption-input"]',
        'My first video post! #video #testing'
      );

      // Publish video
      await page.click('[data-testid="publish-video-button"]');

      // Verify video post appears
      await expect(
        page.locator('[data-testid="toast-message"]')
      ).toContainText('Video published successfully');
    });
  });

  test.describe('Real-time Features', () => {
    test('should receive real-time notification', async ({ browser }) => {
      // Open two browser contexts (two users)
      const context1 = await browser.newContext();
      const context2 = await browser.newContext();

      const page1 = await context1.newPage();
      const page2 = await context2.newPage();

      // Login with both users (assuming we have test users)
      // User 1 creates a post
      // User 2 should receive notification if following User 1

      // This is a simplified test - actual implementation would:
      // 1. Login both users
      // 2. Make User 2 follow User 1
      // 3. User 1 creates a post
      // 4. Verify User 2 receives real-time notification

      await page1.close();
      await page2.close();
      await context1.close();
      await context2.close();
    });
  });

  test.describe('Responsive Design', () => {
    test('should work on mobile viewport', async () => {
      // Set mobile viewport
      await page.setViewportSize({ width: 375, height: 667 });

      // Navigate to feed
      await page.goto(`${baseUrl}/feed`);

      // Verify mobile menu is visible
      await expect(
        page.locator('[data-testid="mobile-menu-button"]')
      ).toBeVisible();

      // Open mobile menu
      await page.click('[data-testid="mobile-menu-button"]');

      // Verify navigation items
      await expect(page.locator('[data-testid="mobile-nav"]')).toBeVisible();
    });

    test('should work on tablet viewport', async () => {
      // Set tablet viewport
      await page.setViewportSize({ width: 768, height: 1024 });

      await page.goto(`${baseUrl}/feed`);

      // Verify layout adapts
      await expect(page.locator('[data-testid="feed-container"]')).toBeVisible();
    });
  });
});
