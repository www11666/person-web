/**
 * 前台独立站点上下文：按用户名解析站点归属用户与全局设置
 */
import { prisma } from "@/lib/prisma";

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
export async function getSiteUser(username: string): Promise<SiteUser | null> {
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
}

/** 全局站点设置（仅需前台用到的字段） */
export async function getSiteSetting() {
  return prisma.siteSetting.findUnique({
    where: { id: "singleton" },
    select: { commentEnabled: true, siteTitle: true, aboutContent: true },
  });
}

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
export async function getSitePlateStats(userId: string): Promise<SitePlateStats> {
  const published = {
    authorId: userId,
    status: "PUBLISHED" as const,
    publishedAt: { not: null },
  };
  const [count, tagCount, agg, latest] = await Promise.all([
    prisma.post.count({ where: { ...published, type: { in: ["POST", "ESSAY"] } } }),
    prisma.tag.count({ where: { userId } }),
    prisma.post.aggregate({ where: published, _sum: { views: true } }),
    prisma.post.findFirst({
      where: published,
      orderBy: { publishedAt: "desc" },
      select: { publishedAt: true },
    }),
  ]);
  return {
    postCount: count,
    tagCount,
    totalViews: agg._sum.views ?? 0,
    latestPublishedAt: latest?.publishedAt ?? null,
  };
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
