/**
 * 服务端输入校验（zod）
 */
import { z } from "zod";
import { POST_STATUSES, POST_TYPES, WALLPAPER_TYPES } from "@/types";

// 允许中文 URL 标识（Next.js 会自动编码），其余仅小写字母、数字与连字符
const slugPattern = /^[a-z0-9\u4e00-\u9fa5]+(?:-[a-z0-9\u4e00-\u9fa5]+)*$/;
const socialKeyPattern = /^[a-zA-Z][a-zA-Z0-9_-]{0,30}$/;
const httpUrlPattern = /^https?:\/\/.+/i;

/** 图形验证码字段（登录 / 注册共用） */
const captchaFields = {
  captchaId: z.string({ required_error: "验证码无效", invalid_type_error: "验证码无效" }).min(1, "验证码无效"),
  captchaCode: z
    .string({ required_error: "请输入验证码", invalid_type_error: "请输入验证码" })
    .trim()
    .min(1, "请输入验证码")
    .max(8, "验证码过长"),
};

/** 登录表单 */
export const loginSchema = z.object({
  username: z
    .string({ required_error: "请输入用户名", invalid_type_error: "请输入用户名" })
    .min(1, "请输入用户名")
    .max(50, "用户名过长"),
  password: z
    .string({ required_error: "请输入密码", invalid_type_error: "请输入密码" })
    .min(1, "请输入密码")
    .max(100, "密码过长"),
  ...captchaFields,
});

/** 注册表单 */
export const registerSchema = z
  .object({
    username: z
      .string({ required_error: "请输入用户名", invalid_type_error: "请输入用户名" })
      .trim()
      .min(3, "用户名至少 3 位")
      .max(50, "用户名过长")
      .regex(/^[a-zA-Z0-9_]+$/, "用户名仅支持字母、数字与下划线"),
    email: z
      .string({ required_error: "请输入邮箱", invalid_type_error: "请输入邮箱" })
      .trim()
      .toLowerCase()
      .max(200, "邮箱过长")
      .email("邮箱格式不正确"),
    password: z
      .string({ required_error: "请输入密码", invalid_type_error: "请输入密码" })
      .min(8, "密码至少 8 位")
      .max(100, "密码过长"),
    confirmPassword: z
      .string({ required_error: "请再次输入密码", invalid_type_error: "请再次输入密码" })
      .min(1, "请再次输入密码"),
    ...captchaFields,
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "两次输入的密码不一致",
    path: ["confirmPassword"],
  });

/** 文章表单 */
export const postSchema = z.object({
  title: z.string().trim().min(1, "标题不能为空").max(200, "标题过长"),
  slug: z
    .string()
    .trim()
    .min(1, "URL 标识不能为空")
    .max(120, "URL 标识过长")
    .regex(slugPattern, "URL 标识仅支持小写字母、数字、中文与连字符"),
  excerpt: z.string().trim().max(500, "摘要过长").optional().or(z.literal("")),
  content: z.string().min(1, "正文不能为空").max(100_000, "正文过长"),
  coverImage: z.string().trim().max(500, "封面图地址过长").optional().or(z.literal("")),
  type: z.enum(POST_TYPES),
  status: z.enum(POST_STATUSES),
  categoryId: z.string().min(1, "请选择分类"),
  tagIds: z.array(z.string()).max(10, "标签数量过多").default([]),
  publishedAt: z.string().datetime().nullable().optional(),
});

/** 分类表单 */
export const categorySchema = z.object({
  name: z.string().trim().min(1, "分类名称不能为空").max(50, "分类名称过长"),
  slug: z
    .string()
    .trim()
    .min(1, "URL 标识不能为空")
    .max(80, "URL 标识过长")
    .regex(slugPattern, "URL 标识仅支持小写字母、数字、中文与连字符"),
  description: z.string().trim().max(300, "描述过长").optional().or(z.literal("")),
});

/** 标签表单 */
export const tagSchema = z.object({
  name: z.string().trim().min(1, "标签名称不能为空").max(50, "标签名称过长"),
  slug: z
    .string()
    .trim()
    .min(1, "URL 标识不能为空")
    .max(80, "URL 标识过长")
    .regex(slugPattern, "URL 标识仅支持小写字母、数字、中文与连字符"),
});

/** 站点设置表单 */
export const settingsSchema = z.object({
  siteTitle: z.string().trim().min(1, "网站标题不能为空").max(100, "网站标题过长"),
  siteDescription: z.string().trim().max(300, "网站描述过长"),
  authorName: z.string().trim().min(1, "作者姓名不能为空").max(50, "作者姓名过长"),
  authorBio: z.string().trim().max(500, "作者简介过长"),
  avatar: z.string().trim().max(500, "头像地址过长").optional().or(z.literal("")),
  aboutContent: z.string().max(20000, "关于页内容过长").default(""),
  socialLinks: z
    .record(z.string().regex(socialKeyPattern), z.string().trim().max(500))
    .refine((links) => Object.keys(links).length <= 20, {
      message: "社交链接数量不能超过 20 个",
    }),
  commentEnabled: z.boolean().default(true),
});

/** 搜索参数 */
export const searchQuerySchema = z.object({
  q: z.string().trim().min(1, "请输入搜索关键词").max(100, "关键词过长"),
});

/** 修改密码表单 */
export const changePasswordSchema = z
  .object({
    currentPassword: z
      .string({ required_error: "请输入当前密码" })
      .min(1, "请输入当前密码")
      .max(100, "密码过长"),
    newPassword: z
      .string({ required_error: "请输入新密码" })
      .min(8, "新密码至少 8 位")
      .max(100, "密码过长"),
    confirmPassword: z.string({ required_error: "请再次输入新密码" }).min(1, "请再次输入新密码"),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "两次输入的新密码不一致",
    path: ["confirmPassword"],
  });

/** 项目表单 */
export const projectSchema = z.object({
  title: z.string().trim().min(1, "项目名称不能为空").max(100, "项目名称过长"),
  description: z.string().trim().min(1, "项目描述不能为空").max(2000, "项目描述过长"),
  coverImage: z.string().trim().max(500, "封面地址过长").optional().or(z.literal("")),
  link: z
    .string()
    .trim()
    .max(500)
    .refine((v) => v === "" || httpUrlPattern.test(v), "项目链接需以 http:// 或 https:// 开头")
    .optional()
    .or(z.literal("")),
  repo: z
    .string()
    .trim()
    .max(500)
    .refine((v) => v === "" || httpUrlPattern.test(v), "仓库地址需以 http:// 或 https:// 开头")
    .optional()
    .or(z.literal("")),
  tags: z.array(z.string().trim().min(1, "标签不能为空").max(30, "单个标签过长")).max(20, "标签数量过多").default([]),
});

/** 说说表单 */
export const noteSchema = z.object({
  content: z.string().trim().min(1, "内容不能为空").max(5000, "内容过长"),
  images: z.array(z.string().trim().max(500, "图片地址过长")).max(9, "最多 9 张图片").default([]),
  mood: z.string().trim().max(20, "心情标签过长").optional().or(z.literal("")),
});

/** 友链表单 */
export const friendSchema = z.object({
  name: z.string().trim().min(1, "站点名称不能为空").max(50, "名称过长"),
  url: z
    .string()
    .trim()
    .min(1, "链接不能为空")
    .max(500, "链接过长")
    .refine((v) => httpUrlPattern.test(v), "链接需以 http:// 或 https:// 开头"),
  avatar: z.string().trim().max(500, "头像地址过长").optional().or(z.literal("")),
  description: z.string().trim().max(300, "描述过长").optional().or(z.literal("")),
});

/** 访客评论提交 */
export const commentSchema = z.object({
  postId: z.string().min(1, "缺少文章 ID"),
  parentId: z.string().min(1).optional().or(z.literal("")),
  nickname: z.string().trim().min(1, "昵称不能为空").max(50, "昵称过长"),
  email: z.string().trim().min(1, "邮箱不能为空").max(200, "邮箱过长").email("邮箱格式不正确"),
  website: z
    .string()
    .trim()
    .max(500, "网址过长")
    .refine((v) => v === "" || httpUrlPattern.test(v), "网址需以 http:// 或 https:// 开头")
    .optional()
    .or(z.literal("")),
  content: z.string().trim().min(1, "评论内容不能为空").max(2000, "评论内容过长"),
});

/** 分页参数 */
export const pageQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
});

/** 个人资料表单 */
export const profileSchema = z.object({
  name: z.string().trim().min(1, "昵称不能为空").max(50, "昵称过长"),
  avatar: z.string().trim().max(500, "头像地址过长").optional().or(z.literal("")),
  bio: z.string().trim().max(500, "简介过长").optional().or(z.literal("")),
  profession: z.string().trim().max(30, "专业过长").optional().or(z.literal("")),
  personaTag: z.string().trim().max(100, "个性标签过长").optional().or(z.literal("")),
  socialLinks: z
    .record(z.string().regex(socialKeyPattern), z.string().trim().max(500))
    .refine((links) => Object.keys(links).length <= 20, {
      message: "社交链接数量不能超过 20 个",
    }),
});

/** QQ音乐官方外链播放器地址前缀 */
export const QQ_MUSIC_EMBED_PREFIX = "https://i.y.qq.com/n2/m/outchain/player/share.html";

/** 音乐曲目表单 */
export const trackSchema = z
  .object({
    title: z.string().trim().min(1, "歌曲名不能为空").max(100, "歌曲名过长"),
    artist: z.string().trim().min(1, "歌手名不能为空").max(50, "歌手名过长"),
    album: z.string().trim().max(100, "专辑名过长").optional().or(z.literal("")),
    cover: z.string().trim().max(500, "封面地址过长").optional().or(z.literal("")),
    src: z.string().trim().min(1, "请提供音频来源").max(2000, "音频地址过长"),
    sourceType: z.enum(["upload", "url", "qqmusic"]).default("url"),
    duration: z.number().positive().nullable().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.sourceType === "qqmusic" && !data.src.startsWith(QQ_MUSIC_EMBED_PREFIX)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["src"], message: "QQ音乐链接无效，请重新解析分享链接" });
    }
  });

/** 照片表单 */
export const photoSchema = z.object({
  src: z.string().trim().min(1, "请提供图片地址").max(2000, "图片地址过长"),
  alt: z.string().trim().min(1, "图片描述不能为空").max(100, "描述过长"),
  caption: z.string().trim().max(200, "标题过长").optional().or(z.literal("")),
  month: z.string().trim().max(20, "月份标注过长").optional().or(z.literal("")),
  sourceType: z.enum(["upload", "url"]).default("url"),
});

/** 壁纸表单 */
export const wallpaperSchema = z.object({
  name: z.string().trim().min(1, "壁纸名称不能为空").max(50, "名称过长"),
  type: z.enum(WALLPAPER_TYPES),
  src: z.string().trim().min(1, "请先上传壁纸文件").max(2000, "地址过长"),
  poster: z.string().trim().max(500, "封面地址过长").optional().or(z.literal("")),
});

/** 壁纸更新（v1 仅启用切换；name/poster 端点保留，UI 暂不提供编辑页） */
export const wallpaperUpdateSchema = z.object({
  name: z.string().trim().min(1, "壁纸名称不能为空").max(50, "名称过长").optional(),
  poster: z.string().trim().max(500, "封面地址过长").optional().or(z.literal("")),
  enabled: z.boolean().optional(),
});

/** 目标表单（进度 0-100） */
export const goalSchema = z.object({
  title: z.string().trim().min(1, "目标不能为空").max(60, "标题过长"),
  detail: z.string().trim().max(200, "备注过长").optional().or(z.literal("")),
  progress: z.coerce
    .number({ invalid_type_error: "进度需为数字" })
    .int("进度需为整数")
    .min(0, "进度最小 0")
    .max(100, "进度最大 100")
    .default(0),
  done: z.boolean().default(false),
  // 截止日 YYYY-MM-DD；空串 = 无期限（服务端转 null）
  targetDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "日期格式不正确")
    .optional()
    .or(z.literal("")),
});

/** 重要日期表单（date 为 YYYY-MM-DD，服务端转本地零点存储） */
export const milestoneSchema = z.object({
  title: z.string().trim().min(1, "日期名称不能为空").max(30, "名称过长"),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "请选择日期"),
  yearly: z.boolean().default(true),
  // 挂靠目标 id；空/缺省 = 不挂靠（服务端校验归属后落库）
  goalId: z.string().max(50).nullable().optional(),
});
