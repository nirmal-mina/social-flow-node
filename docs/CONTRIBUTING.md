# Contributing to Social Flow

Thank you for your interest in contributing to Social Flow! This document provides guidelines and instructions for contributing.

## Table of Contents

- [Code of Conduct](#code-of-conduct)
- [Getting Started](#getting-started)
- [Development Workflow](#development-workflow)
- [Coding Standards](#coding-standards)
- [Testing Guidelines](#testing-guidelines)
- [Pull Request Process](#pull-request-process)
- [Commit Message Convention](#commit-message-convention)
- [Issue Guidelines](#issue-guidelines)

## Code of Conduct

### Our Pledge

We are committed to providing a welcoming and inspiring community for all. Please be respectful and constructive in your interactions.

### Expected Behavior

- Use welcoming and inclusive language
- Be respectful of differing viewpoints
- Accept constructive criticism gracefully
- Focus on what is best for the community
- Show empathy towards other community members

### Unacceptable Behavior

- Harassment, trolling, or discriminatory comments
- Publishing others' private information
- Other conduct which could reasonably be considered inappropriate

## Getting Started

### Prerequisites

- Node.js 20.x or higher
- pnpm 8.x or higher
- Docker (for local development)
- AWS CLI configured
- Git

### Fork and Clone

```bash
# Fork the repository on GitHub

# Clone your fork
git clone https://github.com/YOUR-USERNAME/social-flow-node-backend.git
cd social-flow-node-backend

# Add upstream remote
git remote add upstream https://github.com/original-org/social-flow-node-backend.git
```

### Install Dependencies

```bash
pnpm install
```

### Set Up Local Environment

```bash
# Copy environment template
cp .env.example .env

# Start local services
docker-compose up -d

# Run database migrations
pnpm run migration:up

# Seed test data
pnpm run seed:dev
```

### Verify Setup

```bash
# Run tests
pnpm test

# Start development server
pnpm run dev

# In another terminal, test the API
curl http://localhost:4000/health
```

## Development Workflow

### 1. Create a Branch

```bash
# Update main
git checkout main
git pull upstream main

# Create feature branch
git checkout -b feature/your-feature-name
# or
git checkout -b fix/your-bug-fix
```

### Branch Naming Convention

- `feature/` - New features
- `fix/` - Bug fixes
- `docs/` - Documentation changes
- `refactor/` - Code refactoring
- `test/` - Adding or updating tests
- `chore/` - Maintenance tasks

### 2. Make Changes

```bash
# Make your changes

# Run linter
pnpm run lint

# Fix linting issues
pnpm run lint:fix

# Format code
pnpm run format

# Run tests
pnpm test

# Run type check
pnpm run type-check
```

### 3. Commit Changes

```bash
# Stage changes
git add .

# Commit with conventional commit message
git commit -m "feat: add user profile caching"
```

See [Commit Message Convention](#commit-message-convention) below.

### 4. Push Changes

```bash
# Push to your fork
git push origin feature/your-feature-name
```

### 5. Create Pull Request

1. Go to GitHub
2. Click "New Pull Request"
3. Select your branch
4. Fill out PR template
5. Request reviews

## Coding Standards

### TypeScript Style

We follow the Airbnb TypeScript style guide with some modifications:

```typescript
// ✅ Good
export class UserService {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly cacheService: CacheService
  ) {}

  async getUser(userId: string): Promise<User> {
    const cached = await this.cacheService.get<User>(`user:${userId}`);
    if (cached) return cached;

    const user = await this.userRepository.findById(userId);
    await this.cacheService.set(`user:${userId}`, user, { ttl: 3600 });
    
    return user;
  }
}

// ❌ Bad
export class UserService {
  constructor(private userRepository, private cacheService) {}
  
  async getUser(userId) {
    var cached = await this.cacheService.get(`user:${userId}`);
    if (cached) {
      return cached;
    }
    var user = await this.userRepository.findById(userId);
    await this.cacheService.set(`user:${userId}`, user, { ttl: 3600 });
    return user;
  }
}
```

### Key Principles

- **Use TypeScript**: Always use proper types, avoid `any`
- **Dependency Injection**: Use constructor injection
- **Immutability**: Prefer `const` and readonly
- **Async/Await**: Use async/await over promises
- **Error Handling**: Use custom error classes
- **Documentation**: JSDoc for public APIs

### File Structure

```typescript
// 1. Imports (grouped)
import { injectable } from 'tsyringe';
import type { User } from '@/domain/entities';

// 2. Types/Interfaces
interface UserServiceOptions {
  cacheEnabled?: boolean;
}

// 3. Class/Function
@injectable()
export class UserService {
  // Private fields
  private readonly cacheEnabled: boolean;

  // Constructor
  constructor(options: UserServiceOptions = {}) {
    this.cacheEnabled = options.cacheEnabled ?? true;
  }

  // Public methods
  async getUser(userId: string): Promise<User> {
    // Implementation
  }

  // Private methods
  private async fetchFromCache(key: string): Promise<User | null> {
    // Implementation
  }
}
```

### Naming Conventions

- **Classes**: PascalCase (`UserService`)
- **Functions**: camelCase (`getUserById`)
- **Constants**: UPPER_SNAKE_CASE (`MAX_RETRIES`)
- **Interfaces**: PascalCase with `I` prefix (`IUserRepository`)
- **Types**: PascalCase (`UserCreateInput`)
- **Files**: kebab-case (`user-service.ts`)

## Testing Guidelines

### Test Structure

```typescript
describe('UserService', () => {
  let userService: UserService;
  let mockRepository: MockUserRepository;

  beforeEach(() => {
    mockRepository = new MockUserRepository();
    userService = new UserService(mockRepository);
  });

  describe('getUser', () => {
    it('should return user when found', async () => {
      // Arrange
      const userId = 'user-123';
      const expectedUser = { id: userId, username: 'john' };
      mockRepository.findById.mockResolvedValue(expectedUser);

      // Act
      const result = await userService.getUser(userId);

      // Assert
      expect(result).toEqual(expectedUser);
      expect(mockRepository.findById).toHaveBeenCalledWith(userId);
    });

    it('should throw NotFoundError when user not found', async () => {
      // Arrange
      mockRepository.findById.mockResolvedValue(null);

      // Act & Assert
      await expect(userService.getUser('invalid'))
        .rejects.toThrow(NotFoundError);
    });
  });
});
```

### Test Coverage Requirements

- **Unit Tests**: 80% coverage minimum
- **Integration Tests**: Critical paths
- **E2E Tests**: User workflows
- **Performance Tests**: API endpoints

### Running Tests

```bash
# All tests
pnpm test

# Watch mode
pnpm test:watch

# Coverage
pnpm test:coverage

# Integration tests
pnpm test:integration

# E2E tests
pnpm test:e2e

# Performance tests
pnpm test:performance
```

## Pull Request Process

### Before Creating PR

- [ ] Code is properly formatted (`pnpm run format`)
- [ ] Linting passes (`pnpm run lint`)
- [ ] All tests pass (`pnpm test`)
- [ ] Coverage meets requirements
- [ ] Documentation updated
- [ ] CHANGELOG.md updated (if applicable)

### PR Title

Follow conventional commit format:

```
feat: add user profile caching
fix: resolve feed pagination bug
docs: update deployment guide
refactor: simplify auth middleware
```

### PR Description Template

```markdown
## Description
Brief description of changes

## Type of Change
- [ ] Bug fix
- [ ] New feature
- [ ] Breaking change
- [ ] Documentation update

## Testing
Describe testing performed

## Screenshots (if applicable)
Add screenshots

## Checklist
- [ ] Tests added/updated
- [ ] Documentation updated
- [ ] Breaking changes documented
- [ ] CHANGELOG updated
```

### Review Process

1. Automated checks must pass (CI)
2. At least 2 approvals required
3. All comments addressed
4. Branch up-to-date with main
5. Squash and merge

### After PR Merged

```bash
# Update local main
git checkout main
git pull upstream main

# Delete feature branch
git branch -d feature/your-feature-name
git push origin --delete feature/your-feature-name
```

## Commit Message Convention

We follow [Conventional Commits](https://www.conventionalcommits.org/):

### Format

```
<type>(<scope>): <subject>

<body>

<footer>
```

### Types

- `feat`: New feature
- `fix`: Bug fix
- `docs`: Documentation only
- `style`: Code style changes (formatting)
- `refactor`: Code refactoring
- `perf`: Performance improvement
- `test`: Adding/updating tests
- `chore`: Maintenance tasks
- `ci`: CI/CD changes

### Examples

```bash
# Simple feature
git commit -m "feat: add user profile caching"

# Bug fix with scope
git commit -m "fix(auth): resolve token expiration issue"

# Breaking change
git commit -m "feat!: redesign user API

BREAKING CHANGE: User API now returns different structure"

# With body
git commit -m "refactor: simplify feed algorithm

Removed complex scoring logic and replaced with simpler
approach. Performance improved by 30%."
```

## Issue Guidelines

### Before Creating Issue

- Search existing issues
- Use latest version
- Provide reproduction steps

### Bug Report Template

```markdown
## Bug Description
Clear description of the bug

## Steps to Reproduce
1. Go to '...'
2. Click on '...'
3. See error

## Expected Behavior
What should happen

## Actual Behavior
What actually happens

## Environment
- OS: [e.g., macOS 13]
- Node: [e.g., 20.10.0]
- Package version: [e.g., 1.2.3]

## Additional Context
Logs, screenshots, etc.
```

### Feature Request Template

```markdown
## Feature Description
Clear description of the feature

## Use Case
Why is this feature needed?

## Proposed Solution
How should it work?

## Alternatives Considered
Other approaches

## Additional Context
Mockups, examples, etc.
```

## Development Best Practices

### 1. Keep Changes Small

- One feature/fix per PR
- PRs should be < 400 lines
- Break large features into smaller PRs

### 2. Write Tests First (TDD)

```typescript
// 1. Write failing test
it('should create user', async () => {
  const result = await userService.create({ username: 'john' });
  expect(result.username).toBe('john');
});

// 2. Implement feature
async create(input: UserInput): Promise<User> {
  return this.repository.create(input);
}

// 3. Refactor
```

### 3. Document Public APIs

```typescript
/**
 * Retrieves a user by ID
 * 
 * @param userId - The unique user identifier
 * @returns Promise resolving to User object
 * @throws {NotFoundError} If user doesn't exist
 * @throws {ValidationError} If userId is invalid
 * 
 * @example
 * ```typescript
 * const user = await userService.getUser('user-123');
 * console.log(user.username);
 * ```
 */
async getUser(userId: string): Promise<User> {
  // Implementation
}
```

### 4. Handle Errors Properly

```typescript
// ✅ Good
try {
  const user = await userRepository.findById(userId);
  if (!user) {
    throw new NotFoundError('User not found', { userId });
  }
  return user;
} catch (error) {
  if (error instanceof NotFoundError) {
    throw error;
  }
  throw new DatabaseError('Failed to fetch user', { cause: error });
}

// ❌ Bad
try {
  const user = await userRepository.findById(userId);
  return user;
} catch (error) {
  console.log(error);
  return null;
}
```

## Questions?

- **Slack**: #social-flow-dev
- **Email**: dev@socialflow.com
- **Discussions**: [GitHub Discussions](https://github.com/org/repo/discussions)

## License

By contributing, you agree that your contributions will be licensed under the MIT License.
