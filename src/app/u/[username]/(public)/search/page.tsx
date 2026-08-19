import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSiteUser } from "@/lib/site";
import { searchQuerySchema } from "@/lib/validators";
import { SearchForm } from "@/components/public/search-form";
import { PostCard } from "@/components/public/post-card";
import { EmptyState } from "@/components/ui/empty-state";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "搜索",
  description: "搜索本站文章",
};

// SQLite 的 contains 天然不区分大小写；PostgreSQL 需显式 insensitive
const isSqlite = (process.env.DATABASE_URL ?? "").startsWith("file:");
const matchMode = isSqlite ? undefined : ("insensitive" as const);

export default async function SearchPage({
  params,
  searchParams,
}: {
  params: { username: string };
  searchParams: { q?: string };
}) {
  const user = await getSiteUser(params.username);
  if (!user) notFound();

  const parsed = searchQuerySchema.safeParse({ q: searchParams.q ?? "" });
  const keyword = parsed.success ? parsed.data.q : "";

  const posts = keyword ? await searchPosts(keyword, user.id) : [];

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-4 py-4">
        <h1 className="text-3xl font-bold tracking-tight">搜索</h1>
        <SearchForm defaultValue={searchParams.q ?? ""} username={user.username} />
      </header>

      {!keyword ? (
        <EmptyState title="请输入搜索关键词" description="支持按文章标题与正文内容搜索" />
      ) : posts.length === 0 ? (
        <EmptyState
          title={`未找到与「${parsed.success ? parsed.data.q : ""}」相关的文章`}
          description="换个关键词试试"
        />
      ) : (
        <div className="flex flex-col gap-6">
          <p className="text-sm text-muted-foreground">
            找到 {posts.length} 篇与「{parsed.success ? parsed.data.q : ""}」相关的文章
          </p>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {posts.map((post) => (
              <PostCard key={post.id} post={post} hrefPrefix={`/u/${user.username}/blog`} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

async function searchPosts(keyword: string, authorId: string) {
  return prisma.post.findMany({
    where: {
      type: "POST",
      status: "PUBLISHED",
      publishedAt: { not: null },
      authorId,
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
      content: true,
      coverImage: true,
      views: true,
      publishedAt: true,
      category: { select: { name: true, slug: true } },
      tags: { select: { tag: { select: { name: true, slug: true } } } },
    },
  });
}
