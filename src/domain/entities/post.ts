export class Post {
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
  constructor(data: {
    id: string; authorId: string; content: string; type: string; visibility: string;
    hashtags: string[]; mentions: string[]; likesCount: number; commentsCount: number;
    sharesCount: number; viewsCount: number; createdAt: Date; updatedAt: Date;
  }) {
    Object.assign(this, data);
  }
}
export default Post;
