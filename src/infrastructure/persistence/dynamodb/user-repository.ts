// In-memory UserRepository implementation used only for integration tests to avoid AWS dependencies.
export interface UserRecord {
  id: string;
  username: string;
  email: string;
  displayName?: string;
  bio?: string;
  followerCount: number;
  followingCount: number;
  postCount: number;
  verified: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export class UserRepository {
  private users = new Map<string, UserRecord>();
  private usernameIndex = new Map<string, string>(); // username -> id

  async create(user: UserRecord): Promise<void> {
    const record: UserRecord = { ...user };
    this.users.set(record.id, record);
    this.usernameIndex.set(record.username, record.id);
  }

  async findById(id: string): Promise<UserRecord | null> {
    const u = this.users.get(id);
    return u ? { ...u } : null;
  }

  async findByUsername(username: string): Promise<UserRecord | null> {
    const id = this.usernameIndex.get(username);
    if (!id) return null;
    return this.findById(id);
  }

  async update(id: string, updates: Partial<UserRecord>): Promise<UserRecord> {
    const existing = await this.findById(id);
    if (!existing) throw new Error('User not found');
    const merged: UserRecord = { ...existing, ...updates, updatedAt: new Date() } as UserRecord;
    this.users.set(id, merged);
    if (merged.username !== existing.username) {
      this.usernameIndex.delete(existing.username);
      this.usernameIndex.set(merged.username, id);
    }
    return { ...merged };
  }

  async incrementFollowerCount(id: string): Promise<void> {
    const existing = this.users.get(id);
    if (!existing) return;
    existing.followerCount = (existing.followerCount ?? 0) + 1;
    existing.updatedAt = new Date();
  }
}

export default UserRepository;
