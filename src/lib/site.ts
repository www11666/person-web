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
      socialLinks: true,
    },
  });
}

/** 全局站点设置（仅需前台用到的字段） */
export async function getSiteSetting() {
  return prisma.siteSetting.findUnique({
    where: { id: "singleton" },
    select: { commentEnabled: true, siteTitle: true },
  });
}

/** 名帖数据行：文章数 · 总浏览 · 最近更新 · 建站年份。 */
export interface SitePlateStats {
  /** 已发布内容总数（文章 + 杂谈） */
  postCount: number;
  /** 已发布内容的总浏览量 */
  totalViews: number;
  latestPublishedAt: Date | null;
  /** 站点主建博时间 */
  createdAt: Date | null;
}

/** 计算名帖要展示的统计（home 与 about 复用，SSR 直出）。 */
export async function getSitePlateStats(userId: string): Promise<SitePlateStats> {
  const published = {
    authorId: userId,
    status: "PUBLISHED" as const,
    publishedAt: { not: null },
  };
  const [count, agg, latest, owner] = await Promise.all([
    prisma.post.count({ where: { ...published, type: { in: ["POST", "ESSAY"] } } }),
    prisma.post.aggregate({ where: published, _sum: { views: true } }),
    prisma.post.findFirst({
      where: published,
      orderBy: { publishedAt: "desc" },
      select: { publishedAt: true },
    }),
    prisma.user.findUnique({
      where: { id: userId },
      select: { createdAt: true },
    }),
  ]);
  return {
    postCount: count,
    totalViews: agg._sum.views ?? 0,
    latestPublishedAt: latest?.publishedAt ?? null,
    createdAt: owner?.createdAt ?? null,
  };
}
