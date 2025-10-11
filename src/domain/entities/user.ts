export class User {
  id: string;
  username: string;
  email: string;
  displayName?: string | undefined;
  bio?: string | undefined;
  followerCount: number;
  followingCount: number;
  postCount: number;
  verified: boolean;
  createdAt: Date;
  updatedAt: Date;
  constructor(data: {
    id: string; username: string; email: string; displayName?: string; bio?: string;
    followerCount?: number; followingCount?: number; postCount?: number; verified?: boolean;
    createdAt: Date; updatedAt: Date;
  }) {
    this.id = data.id;
    this.username = data.username;
    this.email = data.email;
  this.displayName = data.displayName ?? undefined;
  this.bio = data.bio ?? undefined;
    this.followerCount = data.followerCount ?? 0;
    this.followingCount = data.followingCount ?? 0;
    this.postCount = data.postCount ?? 0;
    this.verified = data.verified ?? false;
    this.createdAt = data.createdAt;
    this.updatedAt = data.updatedAt;
  }
}
export default User;
