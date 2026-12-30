import { siteOwnerUsername } from "@/lib/site-owner";
import type { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { ok, fail } from "@/lib/api";

export const dynamic = "force-dynamic";

/** 前台文章列表（分页，仅已发布） */
export async function GET(request: NextRequest) {
  try {
    const rawPage = Number(request.nextUrl.searchParams.get("page") ?? "1");
    const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;
    const pageSize = 9;

    const where = {
      type: "POST" as const,
      status: "PUBLISHED" as const,
      publishedAt: { lte: new Date() },
      author: { username: siteOwnerUsername() },
    };
    const total = await prisma.post.count({ where });
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    // 将页码限制在有效范围内，避免 skip 越界造成空查询
    const safePage = Math.min(page, totalPages);

    const posts = await prisma.post.findMany({
      where,
      orderBy: { publishedAt: "desc" },
      skip: (safePage - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        title: true,
        slug: true,
        excerpt: true,
        content: true,
        coverImage: true,
        views: true,
        publishedAt: true,
        category: { select: { name: true, slug: true } },
        tags: { select: { tag: { select: { name: true, slug: true } } } },
      },
    });

    return ok({
      page: safePage,
      pageSize,
      total,
      totalPages,
      posts,
    });
  } catch (error) {
    console.error("文章列表接口错误：", error);
    return fail("获取文章列表失败", 500);
  }
}
