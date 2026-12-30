/**
 * 全局共享类型定义
 */

/** 文章状态（数据库以 String 存储，应用层校验约束） */
export const POST_STATUSES = ["DRAFT", "PUBLISHED"] as const;

export type PostStatus = (typeof POST_STATUSES)[number];

/** 站点社交链接（JSON 对象，序列化为字符串存储） */
export interface SocialLinks {
  github?: string;
  email?: string;
  twitter?: string;
  weibo?: string;
  website?: string;
  [key: string]: string | undefined;
}

/** 目录导航项 */
export interface TocItem {
  level: number;
  text: string;
  slug: string;
}

/** 前台文章列表项（用于卡片渲染） */
export interface PostListItem {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  /** 正文。列表页不下发（阅读时长已由服务端预算为 readingTime），仅详情场景携带 */
  content?: string;
  /** 阅读时长（分钟）。服务端经 toPostListItems 预计算；未传时组件按 content 兜底估算 */
  readingTime?: number;
  coverImage: string | null;
  views: number;
  publishedAt: Date | null;
  category: { name: string; slug: string };
  tags: Array<{ tag: { name: string; slug: string } }>;
}

/** 统一 API 响应格式 */
export interface ApiResponse<T> {
  success: boolean;
  data: T | null;
  error: string | null;
}

/** 文章类型（数据库以 String 存储，应用层校验约束） */
export const POST_TYPES = ["POST", "ESSAY"] as const;

export type PostType = (typeof POST_TYPES)[number];

/** 项目列表项 */
export interface ProjectListItem {
  id: string;
  title: string;
  description: string;
  details: string;
  coverImage: string | null;
  link: string | null;
  repo: string | null;
  tags: string[];
  sortOrder: number;
  createdAt: Date;
}

/** 说说列表项 */
export interface NoteListItem {
  id: string;
  content: string;
  images: string[];
  mood: string | null;
  likes: number;
  createdAt: Date;
}

/** 友链列表项 */
export interface FriendListItem {
  id: string;
  name: string;
  url: string;
  avatar: string | null;
  description: string | null;
  sortOrder: number;
  createdAt: Date;
}

/** 评论项（不含 email，两层楼中楼） */
export interface CommentItem {
  id: string;
  postId: string;
  parentId: string | null;
  nickname: string;
  website: string | null;
  content: string;
  isApproved: boolean;
  createdAt: Date;
  replies?: CommentItem[];
}

/** 音乐曲目列表项 */
export interface TrackListItem {
  id: string;
  title: string;
  artist: string;
  note: string | null;
  album: string | null;
  cover: string | null;
  src: string;
  sourceType: string;
  duration: number | null;
  sortOrder: number;
  createdAt: Date;
}

/** 照片列表项 */
export interface PhotoListItem {
  id: string;
  src: string;
  alt: string;
  caption: string | null;
  month: string | null;
  sortOrder: number;
  createdAt: Date;
}

/** 壁纸类型（数据库以 String 存储，应用层校验约束） */
export const WALLPAPER_TYPES = ["video", "web", "gif", "image"] as const;

export type WallpaperType = (typeof WALLPAPER_TYPES)[number];

/** 壁纸列表项 */
export interface WallpaperListItem {
  id: string;
  name: string;
  type: string;
  src: string;
  poster: string | null;
  enabled: boolean;
  createdAt: Date;
}

/** 目标列表项 */
export interface GoalListItem {
  id: string;
  title: string;
  detail: string | null;
  progress: number;
  done: boolean;
  /** 截止日（本地零点）；null = 无期限 */
  targetDate: Date | null;
  sortOrder: number;
  createdAt: Date;
}

/** 重要日期列表项 */
export interface MilestoneListItem {
  id: string;
  title: string;
  date: Date;
  yearly: boolean;
  /** 挂靠目标 id；null = 未挂靠 */
  goalId: string | null;
  createdAt: Date;
}
