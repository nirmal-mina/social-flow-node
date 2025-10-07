#!/usr/bin/env node
/**
 * Database seeding script
 * Populates DynamoDB with test data for development
 */

import { DynamoDBClient, PutItemCommand } from '@aws-sdk/client-dynamodb';
import { marshall } from '@aws-sdk/util-dynamodb';
import { nanoid } from 'nanoid';

const client = new DynamoDBClient({ region: process.env['REGION'] || 'us-east-1' });
const tableName = process.env['DYNAMODB_TABLE_MAIN'] || 'SocialFlow-Main-dev';

interface SeedUser {
  id: string;
  handle: string;
  email: string;
  displayName: string;
  bio: string;
  followersCount: number;
  followingCount: number;
  isVerified: boolean;
}

interface SeedPost {
  id: string;
  authorId: string;
  text: string;
  hashtags: string[];
  likeCount: number;
  commentCount: number;
  viewCount: number;
  visibility: string;
  moderationStatus: string;
}

async function seedUsers(): Promise<SeedUser[]> {
  console.log('📝 Seeding users...');

  const users: SeedUser[] = [
    {
      id: nanoid(),
      handle: 'alice',
      email: 'alice@example.com',
      displayName: 'Alice Nirmalson',
      bio: 'Tech enthusiast and content creator 🚀',
      followersCount: 1250,
      followingCount: 340,
      isVerified: true,
    },
    {
      id: nanoid(),
      handle: 'bob',
      email: 'bob@example.com',
      displayName: 'Bob Smith',
      bio: 'Software engineer | Open source contributor',
      followersCount: 850,
      followingCount: 200,
      isVerified: false,
    },
    {
      id: nanoid(),
      handle: 'charlie',
      email: 'charlie@example.com',
      displayName: 'Charlie Brown',
      bio: 'Video creator and gamer 🎮',
      followersCount: 5600,
      followingCount: 120,
      isVerified: true,
    },
  ];

  for (const user of users) {
    await client.send(
      new PutItemCommand({
        TableName: tableName,
        Item: marshall({
          PK: `USER#${user.id}`,
          SK: 'PROFILE',
          EntityType: 'USER',
          ...user,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        }),
      }),
    );
    console.log(`  ✅ Created user: @${user.handle}`);
  }

  return users;
}

async function seedPosts(users: SeedUser[]): Promise<SeedPost[]> {
  console.log('\n📝 Seeding posts...');

  const posts: SeedPost[] = [
    {
      id: nanoid(),
      authorId: users[0]!.id,
      text: 'Just deployed my new app to production! 🚀 #typescript #aws',
      hashtags: ['typescript', 'aws'],
      likeCount: 45,
      commentCount: 8,
      viewCount: 320,
      visibility: 'PUBLIC',
      moderationStatus: 'APPROVED',
    },
    {
      id: nanoid(),
      authorId: users[1]!.id,
      text: 'Working on a cool open source project. Check it out! #opensource #nodejs',
      hashtags: ['opensource', 'nodejs'],
      likeCount: 32,
      commentCount: 5,
      viewCount: 180,
      visibility: 'PUBLIC',
      moderationStatus: 'APPROVED',
    },
    {
      id: nanoid(),
      authorId: users[2]!.id,
      text: 'New gaming video is live! Link in bio 🎮 #gaming #youtube',
      hashtags: ['gaming', 'youtube'],
      likeCount: 124,
      commentCount: 23,
      viewCount: 1450,
      visibility: 'PUBLIC',
      moderationStatus: 'APPROVED',
    },
  ];

  for (const post of posts) {
    await client.send(
      new PutItemCommand({
        TableName: tableName,
        Item: marshall({
          PK: `POST#${post.id}`,
          SK: 'METADATA',
          EntityType: 'POST',
          GSI1PK: 'POST',
          GSI1SK: new Date().toISOString(),
          GSI3PK: `USER#${post.authorId}`,
          GSI3SK: new Date().toISOString(),
          ...post,
          media: [],
          mentions: [],
          shareCount: 0,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        }),
      }),
    );
    console.log(`  ✅ Created post by @${users.find((u) => u.id === post.authorId)?.handle}`);
  }

  return posts;
}

async function seedFollows(users: SeedUser[]): Promise<void> {
  console.log('\n📝 Seeding follows...');

  // Alice follows Bob
  await client.send(
    new PutItemCommand({
      TableName: tableName,
      Item: marshall({
        PK: `USER#${users[0]!.id}`,
        SK: `FOLLOWING#${users[1]!.id}`,
        EntityType: 'FOLLOW',
        followerId: users[0]!.id,
        followingId: users[1]!.id,
        createdAt: new Date().toISOString(),
      }),
    }),
  );

  // Bob follows Alice
  await client.send(
    new PutItemCommand({
      TableName: tableName,
      Item: marshall({
        PK: `USER#${users[1]!.id}`,
        SK: `FOLLOWING#${users[0]!.id}`,
        EntityType: 'FOLLOW',
        followerId: users[1]!.id,
        followingId: users[0]!.id,
        createdAt: new Date().toISOString(),
      }),
    }),
  );

  // Charlie follows Alice
  await client.send(
    new PutItemCommand({
      TableName: tableName,
      Item: marshall({
        PK: `USER#${users[2]!.id}`,
        SK: `FOLLOWING#${users[0]!.id}`,
        EntityType: 'FOLLOW',
        followerId: users[2]!.id,
        followingId: users[0]!.id,
        createdAt: new Date().toISOString(),
      }),
    }),
  );

  console.log('  ✅ Created follow relationships');
}

async function seed(): Promise<void> {
  console.log(`
╔═══════════════════════════════════════════════════════════╗
║                                                           ║
║          Social Flow - Database Seeding                   ║
║                                                           ║
║  Table: ${tableName.padEnd(42)} ║
║                                                           ║
╚═══════════════════════════════════════════════════════════╝
  `);

  try {
    const users = await seedUsers();
    await seedPosts(users);
    await seedFollows(users);

    console.log(`
╔═══════════════════════════════════════════════════════════╗
║                                                           ║
║         ✅ Seeding completed successfully!                ║
║                                                           ║
║  Users: ${users.length.toString().padEnd(46)} ║
║  Posts: 3                                                 ║
║  Follows: 3                                               ║
║                                                           ║
╚═══════════════════════════════════════════════════════════╝

🎉 Test data is ready!
    `);
  } catch (error) {
    console.error('❌ Seeding failed:', error);
    process.exit(1);
  }
}

// Run seeding
seed();
