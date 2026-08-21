import type { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { searchQuerySchema } from "@/lib/validators";
import { ok, fail } from "@/lib/api";

export const dynamic = "force-dynamic";

// SQLite 的 contains 天然不区分大小写；PostgreSQL 需显式 insensitive
const isSqlite = (process.env.DATABASE_URL ?? "").startsWith("file:");
const matchMode = isSqlite ? undefined : ("insensitive" as const);

/** 前台按用户范围搜索（标题 + 正文），数据库层过滤并限制结果数量 */
export async function GET(request: NextRequest) {
  try {
    const q = request.nextUrl.searchParams.get("q") ?? "";
    const user = request.nextUrl.searchParams.get("user") ?? "";
    const parsed = searchQuerySchema.safeParse({ q });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "参数错误", 400);
    }

    const keyword = parsed.data.q;

    // 按 user 定位所属用户
    const owner = await prisma.user.findUnique({
      where: { username: user },
      select: { id: true },
    });
    if (!owner) return fail("用户不存在", 404);

    const posts = await prisma.post.findMany({
      where: {
        type: "POST",
        status: "PUBLISHED",
        publishedAt: { not: null },
        authorId: owner.id,
        OR: [
          { title: { contains: keyword, ...(matchMode ? { mode: matchMode } : {}) } },
          { content: { contains: keyword, ...(matchMode ? { mode: matchMode } : {}) } },
        ],
      },
      orderBy: { publishedAt: "desc" },
      take: 50,
      select: {
        id: true,
        title: true,
        slug: true,
        excerpt: true,
        coverImage: true,
        views: true,
        publishedAt: true,
        category: { select: { name: true, slug: true } },
        tags: { select: { tag: { select: { name: true, slug: true } } } },
      },
    });

    return ok({ keyword, total: posts.length, posts });
  } catch (error) {
    console.error("搜索接口错误：", error);
    return fail("搜索失败", 500);
  }
}
