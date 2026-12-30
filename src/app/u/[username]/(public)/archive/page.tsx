import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSiteUser } from "@/lib/site";
import { CollectionHeader } from "@/components/public/collection-header";
import { ArchiveIndex, type ArchiveGroup } from "@/components/public/archive-index";
import { EmptyState } from "@/components/ui/empty-state";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "归档",
  description: "按年月时间线浏览全部文章",
};

/** 条目内短日期 MM.DD（年份已由卷标标出） */
function monthDay(date: Date): string {
  return `${String(date.getMonth() + 1).padStart(2, "0")}.${String(date.getDate()).padStart(2, "0")}`;
}

export default async function ArchivePage({ params: routeParams }: { params: Promise<{ username: string }> }) {
  const params = await routeParams;
  const user = await getSiteUser(params.username);
  if (!user) notFound();

  const posts = await prisma.post.findMany({
    where: {
      type: "POST",
      status: "PUBLISHED",
      publishedAt: { lte: new Date() },
      authorId: user.id,
    },
    orderBy: { publishedAt: "desc" },
    select: { title: true, slug: true, publishedAt: true },
  });

  /* 按年分卷；Map 保持插入序（倒序年卷）；日期序列化为纯字符串再交给客户端 */
  const groups = new Map<string, ArchiveGroup["items"]>();
  for (const post of posts) {
    if (!post.publishedAt) continue;
    const key = String(post.publishedAt.getFullYear());
    const items = groups.get(key) ?? [];
    items.push({
      slug: post.slug,
      title: post.title,
      date: monthDay(post.publishedAt),
    });
    groups.set(key, items);
  }
  const archiveGroups: ArchiveGroup[] = Array.from(groups.entries()).map(([year, items]) => ({
    year,
    items,
  }));

  return (
    <div className="flex flex-col gap-6 sm:gap-8">
      <CollectionHeader section="archive" ownerId={user.id} description={`共 ${posts.length} 篇文章 · 按年份浏览`} />

      {posts.length === 0 ? (
        <EmptyState title="暂无归档文章" />
      ) : (
        <ArchiveIndex groups={archiveGroups} basePath={`/u/${user.username}/blog`} />
      )}
    </div>
  );
}
