# GraphQL API Documentation

## Overview

The Social Flow GraphQL API provides a modern, type-safe, and flexible interface for building web and mobile applications. Built with Apollo Server, it offers real-time subscriptions via WebSocket, intelligent data batching with DataLoader, and comprehensive authentication and authorization.

## Why GraphQL?

### Advantages over REST

1. **Single Endpoint** - One endpoint (`/graphql`) instead of many REST endpoints
2. **Query Exactly What You Need** - No over-fetching or under-fetching
3. **Strong Typing** - Schema provides type safety and IDE autocomplete
4. **Real-time Updates** - WebSocket subscriptions for live data
5. **Efficient Batching** - DataLoader prevents N+1 query problems
6. **Introspection** - Self-documenting API with GraphiQL explorer

### Performance Benefits

| Feature | REST | GraphQL |
|---------|------|---------|
| Requests for post + author + comments | 3+ requests | 1 request |
| Data transfer | Full objects | Only requested fields |
| N+1 queries | Common problem | Solved with DataLoader |
| Real-time updates | Polling or SSE | WebSocket subscriptions |
| Type safety | Manual/OpenAPI | Built-in schema |

## Architecture

```
┌──────────────────┐
│   Client (Web/   │
│   Mobile/API)    │
└────────┬─────────┘
         │ HTTP/WebSocket
         ▼
┌──────────────────┐
│  Apollo Server   │
│  - Schema        │
│  - Resolvers     │
│  - Directives    │
└────────┬─────────┘
         │
         ├─────────────────┐
         │                 │
         ▼                 ▼
┌──────────────┐  ┌───────────────┐
│  DataLoaders │  │  Context      │
│  (Batching)  │  │  - Auth       │
│              │  │  - Services   │
└──────┬───────┘  │  - Repos      │
       │          └───────┬───────┘
       │                  │
       ▼                  ▼
┌──────────────────────────────┐
│     Domain Layer             │
│  - Use Cases                 │
│  - Services                  │
│  - Repositories              │
└──────────────────────────────┘
```

## Getting Started

### Installation

```bash
# Install dependencies
pnpm add @apollo/server express graphql graphql-ws ws
pnpm add @graphql-tools/schema @graphql-tools/utils
pnpm add dataloader graphql-subscriptions

# Install types
pnpm add -D @types/express @types/ws
```

### Start Server

```typescript
import { startGraphQLServer } from './interfaces/graphql/apollo-server';

// Start on port 4000
await startGraphQLServer(4000);

// Server ready at:
// - HTTP: http://localhost:4000/graphql
// - WebSocket: ws://localhost:4000/graphql
```

### GraphiQL Explorer

Visit `http://localhost:4000/graphql` in your browser for interactive API explorer with:
- Schema documentation
- Autocomplete
- Query validation
- Real-time execution

## Authentication

### Get Access Token

```graphql
mutation Login {
  login(email: "user@example.com", password: "password") {
    token
    refreshToken
    user {
      id
      username
      email
    }
    expiresIn
  }
}
```

### Use Token in Requests

**HTTP Headers:**
```
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**JavaScript (fetch):**
```javascript
const response = await fetch('http://localhost:4000/graphql', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`,
  },
  body: JSON.stringify({
    query: '{ me { id username } }'
  }),
});
```

**Apollo Client:**
```javascript
import { ApolloClient, InMemoryCache, createHttpLink } from '@apollo/client';
import { setContext } from '@apollo/client/link/context';

const httpLink = createHttpLink({
  uri: 'http://localhost:4000/graphql',
});

const authLink = setContext((_, { headers }) => {
  const token = localStorage.getItem('token');
  return {
    headers: {
      ...headers,
      authorization: token ? `Bearer ${token}` : "",
    }
  }
});

const client = new ApolloClient({
  link: authLink.concat(httpLink),
  cache: new InMemoryCache()
});
```

## Core Queries

### Get Current User

```graphql
query Me {
  me {
    id
    username
    email
    displayName
    bio
    avatarUrl
    followerCount
    followingCount
    postCount
    isVerified
    subscription {
      plan
      status
    }
  }
}
```

### Get User Profile

```graphql
query UserProfile($username: String!) {
  user(username: $username) {
    id
    username
    displayName
    bio
    avatarUrl
    followerCount
    followingCount
    postCount
    isFollowing
    posts(first: 10) {
      edges {
        node {
          id
          content
          likeCount
          commentCount
          createdAt
        }
      }
    }
  }
}
```

### Get Feed

```graphql
query HomeFeed($first: Int = 20, $after: String) {
  feed(type: HOME, first: $first, after: $after) {
    posts {
      edges {
        node {
          id
          content
          author {
            id
            username
            avatarUrl
            isVerified
          }
          media {
            id
            type
            url
            thumbnailUrl
          }
          likeCount
          commentCount
          shareCount
          isLiked
          isBookmarked
          createdAt
        }
        cursor
      }
      pageInfo {
        hasNextPage
        endCursor
      }
      totalCount
    }
    refreshedAt
  }
}
```

### Search

```graphql
query Search($query: String!, $type: SearchType, $first: Int = 20) {
  search(query: $query, type: $type, first: $first) {
    edges {
      node {
        ... on User {
          id
          username
          displayName
          avatarUrl
          followerCount
        }
        ... on Post {
          id
          content
          author {
            username
            avatarUrl
          }
          likeCount
          commentCount
        }
        ... on Hashtag {
          name
          postCount
          trendingRank
        }
      }
      score
    }
    totalCount
  }
}
```

### Get Post with Comments

```graphql
query PostDetail($postId: ID!) {
  post(id: $postId) {
    id
    content
    author {
      id
      username
      displayName
      avatarUrl
      isVerified
    }
    media {
      id
      type
      url
      thumbnailUrl
      width
      height
    }
    likeCount
    commentCount
    shareCount
    viewCount
    isLiked
    isBookmarked
    hashtags
    comments(first: 20) {
      edges {
        node {
          id
          content
          author {
            username
            avatarUrl
          }
          likeCount
          isLiked
          createdAt
          replies(first: 5) {
            edges {
              node {
                id
                content
                author {
                  username
                  avatarUrl
                }
                createdAt
              }
            }
          }
        }
      }
      totalCount
    }
    createdAt
  }
}
```

## Core Mutations

### Create Post

```graphql
mutation CreatePost($input: CreatePostInput!) {
  createPost(input: $input) {
    id
    content
    author {
      username
    }
    likeCount
    commentCount
    createdAt
  }
}

# Variables
{
  "input": {
    "content": "Hello, GraphQL! 🚀",
    "mediaIds": [],
    "visibility": "PUBLIC"
  }
}
```

### Like Post

```graphql
mutation LikePost($postId: ID!) {
  likePost(postId: $postId) {
    id
    likeCount
    isLiked
  }
}
```

### Create Comment

```graphql
mutation CreateComment($input: CreateCommentInput!) {
  createComment(input: $input) {
    id
    content
    author {
      username
      avatarUrl
    }
    likeCount
    createdAt
  }
}

# Variables
{
  "input": {
    "postId": "post_123",
    "content": "Great post!",
    "parentCommentId": null
  }
}
```

### Follow User

```graphql
mutation FollowUser($userId: ID!) {
  followUser(userId: $userId) {
    id
    username
    followerCount
    isFollowing
  }
}
```

### Create Livestream

```graphql
mutation CreateLivestream($input: CreateLivestreamInput!) {
  createLivestream(input: $input) {
    id
    title
    description
    streamKey
    ingestUrl
    playbackUrl
    status
  }
}

# Variables
{
  "input": {
    "title": "Live Coding Session",
    "description": "Building a GraphQL API",
    "category": "Technology",
    "tags": ["coding", "graphql", "tutorial"],
    "chatEnabled": true
  }
}
```

## Real-Time Subscriptions

### Subscribe to Notifications

```graphql
subscription NotificationReceived {
  notificationReceived {
    id
    type
    title
    body
    actor {
      username
      avatarUrl
    }
    post {
      id
      content
    }
    createdAt
  }
}
```

**JavaScript Client:**
```javascript
import { GraphQLWsLink } from '@apollo/client/link/subscriptions';
import { createClient } from 'graphql-ws';

const wsLink = new GraphQLWsLink(createClient({
  url: 'ws://localhost:4000/graphql',
  connectionParams: {
    authorization: `Bearer ${token}`,
  },
}));

client.subscribe({
  query: gql`
    subscription {
      notificationReceived {
        id
        type
        title
        body
      }
    }
  `,
}).subscribe({
  next: (data) => {
    console.log('New notification:', data);
    // Show notification to user
  },
  error: (error) => {
    console.error('Subscription error:', error);
  },
});
```

### Subscribe to Post Updates

```graphql
subscription PostCreated($authorId: ID) {
  postCreated(authorId: $authorId) {
    id
    content
    author {
      username
      avatarUrl
    }
    createdAt
  }
}
```

### Subscribe to Livestream Updates

```graphql
subscription LivestreamStarted($streamerId: ID) {
  livestreamStarted(streamerId: $streamerId) {
    id
    title
    streamer {
      username
      avatarUrl
    }
    playbackUrl
    viewerCount
  }
}
```

### Subscribe to Chat Messages

```graphql
subscription ChatMessages($streamId: ID!) {
  chatMessageReceived(streamId: $streamId) {
    id
    streamId
    user {
      username
      avatarUrl
    }
    message
    timestamp
  }
}
```

## Pagination (Relay Cursor-Based)

GraphQL uses cursor-based pagination following the Relay spec:

```graphql
query PaginatedPosts($first: Int!, $after: String) {
  posts(first: $first, after: $after) {
    edges {
      node {
        id
        content
      }
      cursor  # Use this for pagination
    }
    pageInfo {
      hasNextPage      # Are there more results?
      hasPreviousPage  # Are there previous results?
      startCursor      # First cursor in this page
      endCursor        # Last cursor in this page (use for next page)
    }
    totalCount  # Total number of items
  }
}
```

**Fetching Next Page:**
```javascript
// First page
const { data } = await client.query({
  query: POSTS_QUERY,
  variables: { first: 20 }
});

// Next page
const { data: nextPage } = await client.query({
  query: POSTS_QUERY,
  variables: {
    first: 20,
    after: data.posts.pageInfo.endCursor  // Use endCursor
  }
});
```

## Custom Directives

### @auth - Require Authentication

```graphql
type Query {
  me: User @auth
  notifications: [Notification!]! @auth
}
```

Throws error if user is not authenticated:
```json
{
  "errors": [{
    "message": "Authentication required",
    "extensions": {
      "code": "UNAUTHENTICATED",
      "statusCode": 401
    }
  }]
}
```

### @subscription - Require Subscription Plan

```graphql
type Mutation {
  createLivestream: Livestream @subscription(plan: PRO)
  uploadMedia: Media @subscription(plan: PRO)
}
```

Throws error if user doesn't have required plan:
```json
{
  "errors": [{
    "message": "This feature requires PRO subscription",
    "extensions": {
      "code": "FORBIDDEN",
      "statusCode": 403
    }
  }]
}
```

### @rateLimit - Apply Rate Limiting

```graphql
type Mutation {
  createPost: Post @rateLimit(max: 100, window: 3600)
}
```

- `max`: Maximum requests allowed
- `window`: Time window in seconds

Throws error if limit exceeded:
```json
{
  "errors": [{
    "message": "Rate limit exceeded for createPost. Try again in 60 minutes.",
    "extensions": {
      "code": "RATE_LIMIT_EXCEEDED",
      "statusCode": 429
    }
  }]
}
```

## DataLoader (N+1 Prevention)

DataLoader batches and caches data requests to prevent N+1 query problems.

### Problem Example (Without DataLoader)

```graphql
query {
  posts(first: 10) {  # 1 query
    edges {
      node {
        author {      # 10 queries! (N+1 problem)
          username
        }
      }
    }
  }
}
```

**Total: 11 queries** ❌

### Solution (With DataLoader)

```graphql
query {
  posts(first: 10) {  # 1 query for posts
    edges {
      node {
        author {      # 1 batched query for all authors!
          username
        }
      }
    }
  }
}
```

**Total: 2 queries** ✅

### DataLoader Implementation

```typescript
// User loader batches user lookups
const userLoader = new DataLoader(async (userIds: readonly string[]) => {
  // Single query for all users
  const users = await userRepository.findByIds(Array.from(userIds));
  const userMap = new Map(users.map(user => [user.id, user]));
  return userIds.map(id => userMap.get(id) || null);
});

// Usage in resolver
Post: {
  author: (post, _, context) => {
    // DataLoader batches these calls
    return context.loaders.userLoader.load(post.authorId);
  }
}
```

## Error Handling

All errors follow a standardized format:

```json
{
  "errors": [
    {
      "message": "Human-readable error message",
      "locations": [{ "line": 2, "column": 3 }],
      "path": ["field", "nestedField"],
      "extensions": {
        "code": "ERROR_CODE",
        "statusCode": 400,
        "details": {},
        "timestamp": "2024-10-07T10:30:45.123Z"
      }
    }
  ],
  "data": null
}
```

### Error Codes

| Code | Status | Description |
|------|--------|-------------|
| `UNAUTHENTICATED` | 401 | Authentication required |
| `FORBIDDEN` | 403 | Permission denied |
| `BAD_USER_INPUT` | 400 | Invalid input data |
| `NOT_FOUND` | 404 | Resource not found |
| `RATE_LIMIT_EXCEEDED` | 429 | Too many requests |
| `QUERY_TOO_COMPLEX` | 400 | Query complexity exceeded |
| `INTERNAL_SERVER_ERROR` | 500 | Unexpected error |

## Performance Optimization

### Query Complexity Limiting

Prevents expensive queries from overloading the server:

```graphql
# This query would be rejected
query ExpensiveQuery {
  users(first: 1000) {
    followers(first: 1000) {
      posts(first: 1000) {
        comments(first: 1000) {
          # Complexity: 1000 * 1000 * 1000 * 1000 = 1 trillion!
        }
      }
    }
  }
}
```

**Error:**
```json
{
  "errors": [{
    "message": "Query is too complex: 1500. Maximum allowed complexity: 1000"
  }]
}
```

### Caching Strategies

1. **Per-Request Caching** - DataLoader caches for request duration
2. **Redis Caching** - Cache expensive operations (feed generation, trending posts)
3. **CDN Caching** - Cache public data at edge locations

### Best Practices

✅ **DO:**
- Request only fields you need
- Use pagination for large lists
- Batch similar queries using fragments
- Use subscriptions for real-time updates
- Set reasonable `first` limits (20-100)

❌ **DON'T:**
- Request deeply nested data (> 5 levels)
- Over-fetch data you won't use
- Poll for updates (use subscriptions)
- Request 1000+ items at once
- Skip pagination cursors

## Monitoring & Observability

### CloudWatch Metrics

- `graphql.request.duration` - Request latency by operation
- `graphql.errors` - Error count by operation
- `graphql.query.complexity` - Query complexity distribution
- `dataloader.*.batch` - DataLoader batch sizes
- `graphql.subscription.active` - Active WebSocket connections

### Logging

All GraphQL operations are logged with structured context:

```json
{
  "level": "info",
  "message": "GraphQL request completed",
  "operation": "GetUserProfile",
  "duration": 45,
  "errors": 0,
  "userId": "usr_123",
  "timestamp": "2024-10-07T10:30:45.123Z"
}
```

## Testing

### Query Testing

```typescript
import { ApolloServer } from '@apollo/server';

const testServer = new ApolloServer({
  typeDefs,
  resolvers,
});

it('should get current user', async () => {
  const response = await testServer.executeOperation({
    query: '{ me { id username } }',
  }, {
    contextValue: {
      user: { id: 'usr_123', username: 'testuser' },
      isAuthenticated: true,
    },
  });

  expect(response.body.kind).toBe('single');
  expect(response.body.singleResult.data?.me).toEqual({
    id: 'usr_123',
    username: 'testuser',
  });
});
```

### Integration Testing

```typescript
import request from 'supertest';
import { app } from './apollo-server';

it('should create post', async () => {
  const mutation = `
    mutation {
      createPost(input: { content: "Test post" }) {
        id
        content
      }
    }
  `;

  const response = await request(app)
    .post('/graphql')
    .set('Authorization', `Bearer ${token}`)
    .send({ query: mutation })
    .expect(200);

  expect(response.body.data.createPost.content).toBe('Test post');
});
```

## Client Examples

### React (Apollo Client)

```jsx
import { useQuery, useMutation, useSubscription, gql } from '@apollo/client';

const GET_FEED = gql`
  query GetFeed {
    feed(type: HOME, first: 20) {
      posts {
        edges {
          node {
            id
            content
            author {
              username
              avatarUrl
            }
          }
        }
      }
    }
  }
`;

const CREATE_POST = gql`
  mutation CreatePost($content: String!) {
    createPost(input: { content: $content }) {
      id
      content
    }
  }
`;

const NOTIFICATION_SUBSCRIPTION = gql`
  subscription {
    notificationReceived {
      id
      title
      body
    }
  }
`;

function Feed() {
  const { data, loading, error } = useQuery(GET_FEED);
  const [createPost] = useMutation(CREATE_POST);
  const { data: notification } = useSubscription(NOTIFICATION_SUBSCRIPTION);

  if (loading) return <div>Loading...</div>;
  if (error) return <div>Error: {error.message}</div>;

  return (
    <div>
      {data.feed.posts.edges.map(({ node: post }) => (
        <Post key={post.id} post={post} />
      ))}
    </div>
  );
}
```

### React Native

```typescript
import { ApolloClient, InMemoryCache, ApolloProvider } from '@apollo/client';

const client = new ApolloClient({
  uri: 'https://api.socialflow.com/graphql',
  cache: new InMemoryCache(),
  headers: {
    authorization: `Bearer ${token}`,
  },
});

function App() {
  return (
    <ApolloProvider client={client}>
      <Navigation />
    </ApolloProvider>
  );
}
```

### Node.js (Server-side)

```javascript
const { ApolloClient, InMemoryCache, gql } = require('@apollo/client');
const fetch = require('cross-fetch');

const client = new ApolloClient({
  uri: 'https://api.socialflow.com/graphql',
  cache: new InMemoryCache(),
  fetch,
});

async function getUserPosts(username) {
  const { data } = await client.query({
    query: gql`
      query GetUserPosts($username: String!) {
        user(username: $username) {
          posts(first: 10) {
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
    variables: { username },
  });

  return data.user.posts.edges.map(edge => edge.node);
}
```

## Migration from REST

### REST → GraphQL Comparison

**REST:**
```
GET /api/users/123
GET /api/users/123/posts
GET /api/posts/456/comments
```

**GraphQL:**
```graphql
query {
  user(id: "123") {
    id
    username
    posts(first: 10) {
      edges {
        node {
          id
          content
          comments(first: 5) {
            edges {
              node {
                id
                content
              }
            }
          }
        }
      }
    }
  }
}
```

**Benefits:**
- 1 request instead of 3
- Exact data needed, no over-fetching
- Single network round-trip
- Type-safe with schema validation

## Roadmap

### Phase 1: Current Implementation ✅
- Apollo Server setup
- Schema definitions
- Query/Mutation resolvers
- DataLoader configuration
- WebSocket subscriptions
- Custom directives (@auth, @subscription, @rateLimit)
- Error handling
- Documentation

### Phase 2: Enhanced Features (Q1 2025)
- File upload with multipart
- Batch mutations
- Schema stitching for microservices
- GraphQL Codegen for type generation
- Persisted queries for performance
- Query whitelisting

### Phase 3: Advanced Capabilities (Q2 2025)
- Federation for distributed graph
- Real-time collaboration features
- GraphQL subscriptions at scale (Redis PubSub)
- Advanced caching strategies
- Query cost analysis

## References

- [Apollo Server Documentation](https://www.apollographql.com/docs/apollo-server/)
- [GraphQL Specification](https://spec.graphql.org/)
- [DataLoader](https://github.com/graphql/dataloader)
- [Relay Cursor Pagination](https://relay.dev/graphql/connections.htm)
- [GraphQL Best Practices](https://graphql.org/learn/best-practices/)
