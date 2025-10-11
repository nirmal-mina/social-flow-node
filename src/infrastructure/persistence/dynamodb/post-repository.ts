// In-memory PostRepository implementation used only for integration tests.
export interface PostRecord {
	id: string;
	authorId: string;
	content: string;
	type: string;
	visibility: string;
	hashtags: string[];
	mentions: string[];
	likesCount: number;
	commentsCount: number;
	sharesCount: number;
	viewsCount: number;
	createdAt: Date;
	updatedAt: Date;
}

export class PostRepository {
	private posts = new Map<string, PostRecord>();

	async create(post: PostRecord): Promise<void> {
		this.posts.set(post.id, { ...post });
	}

	async findById(id: string): Promise<PostRecord | null> {
		const p = this.posts.get(id);
		return p ? { ...p } : null;
	}

	async findByAuthor(authorId: string): Promise<PostRecord[]> {
		return Array.from(this.posts.values()).filter(p => p.authorId === authorId);
	}

	async findByHashtag(tag: string): Promise<PostRecord[]> {
		return Array.from(this.posts.values()).filter(p => p.hashtags.includes(tag));
	}

	async incrementLikes(id: string): Promise<void> {
		const p = this.posts.get(id);
		if (p) { p.likesCount += 1; p.updatedAt = new Date(); }
	}

	async delete(id: string): Promise<void> {
		this.posts.delete(id);
	}
}

export default PostRepository;
