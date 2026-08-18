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
