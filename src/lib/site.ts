/**
 * 前台独立站点上下文：按用户名解析站点归属用户与全局设置
 *
 * 读函数一律用 React cache() 包裹：layout、页面体、generateMetadata 在同一请求里
 * 会各自调用同一批查询（getSiteUser 尤其高频），cache() 按请求参数去重，
 * 一次渲染全程只打一次库。
 */
import { siteOwnerUsername } from "@/lib/site-owner";
import { cache } from "react";
import { prisma } from "@/lib/prisma";
import { estimateReadingTime } from "@/lib/utils";

export type SiteUser = {
  id: string;
  username: string;
  name: string;
  avatar: string | null;
  bio: string | null;
  profession: string | null;
  personaTag: string | null;
  socialLinks: string;
};

/** 按用户名解析站点主人；用户不存在返回 null */
export const getSiteUser = cache(async (username: string): Promise<SiteUser | null> => {
  if (username !== siteOwnerUsername()) return null;
  return prisma.user.findUnique({
    where: { username },
    select: {
      id: true,
      username: true,
      name: true,
      avatar: true,
      bio: true,
      profession: true,
      personaTag: true,
      socialLinks: true,
    },
  });
});

/** 全局站点设置（仅需前台用到的字段） */
export const getSiteSetting = cache(async () => {
  return prisma.siteSetting.findUnique({
    where: { id: "singleton" },
    select: { commentEnabled: true, siteTitle: true, aboutContent: true },
  });
});

/** 最近一篇已发布内容的发布时间（种子与名帖统计共用；带请求级缓存） */
export const getLatestPublishedAt = cache(async (userId: string): Promise<Date | null> => {
  const latest = await prisma.post.findFirst({
    where: { authorId: userId, status: "PUBLISHED", publishedAt: { lte: new Date() } },
    orderBy: { publishedAt: "desc" },
    select: { publishedAt: true },
  });
  return latest?.publishedAt ?? null;
});

/** 名帖数据行：文章数 · 标签数 · 总浏览 · 最近更新。 */
export interface SitePlateStats {
  /** 已发布内容总数（文章 + 杂谈） */
  postCount: number;
  /** 标签总数（与标签页所见一致） */
  tagCount: number;
  /** 已发布内容的总浏览量（文章详情页真实自增） */
  totalViews: number;
  latestPublishedAt: Date | null;
}

/** 计算名帖要展示的统计（home 与 about 复用，SSR 直出）。 */
export const getSitePlateStats = cache(async (userId: string): Promise<SitePlateStats> => {
  const published = {
    authorId: userId,
    status: "PUBLISHED" as const,
    publishedAt: { lte: new Date() },
  };
  const [count, tagCount, agg, latestPublishedAt] = await Promise.all([
    prisma.post.count({ where: { ...published, type: { in: ["POST", "ESSAY"] } } }),
    prisma.tag.count({ where: { userId } }),
    prisma.post.aggregate({ where: published, _sum: { views: true } }),
    getLatestPublishedAt(userId),
  ]);
  return {
    postCount: count,
    tagCount,
    totalViews: agg._sum.views ?? 0,
    latestPublishedAt,
  };
});

/**
 * 列表行整形：服务端算好阅读时长后剥离正文。
 * 列表页的 select 里 content 只为估算「X 分钟」，算完即弃，
 * 避免整篇 markdown 序列化进 RSC payload / 客户端 props。
 */
export function toPostListItems<T extends { content: string | null }>(
  posts: T[]
): Array<Omit<T, "content"> & { readingTime: number }> {
  return posts.map(({ content, ...rest }) => ({
    ...rest,
    readingTime: estimateReadingTime(content ?? ""),
  }));
}

/** 关于页目标清单（展示序 = 后台 sortOrder，完成沉底由前台渲染处理） */
export async function getSiteGoals(userId: string) {
  return prisma.goal.findMany({
    where: { userId },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    select: { id: true, title: true, detail: true, progress: true, done: true, targetDate: true },
  });
}

/** 关于页日历的重要日期（yearly 年年重复，单次日程过期末自隐） */
export async function getSiteMilestones(userId: string) {
  return prisma.milestone.findMany({
    where: { userId },
    select: {
      id: true, title: true, date: true, yearly: true,
      goal: { select: { title: true, progress: true, done: true } },
    },
  });
}
