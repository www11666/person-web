import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSiteUser, toPostListItems } from "@/lib/site";
import { CollectionHeader } from "@/components/public/collection-header";
import { PostCard } from "@/components/public/post-card";
import { EmptyState } from "@/components/ui/empty-state";

import { getPagination } from "@/lib/utils";
import { Pagination } from "@/components/public/pagination";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "杂谈",
  description: "随笔、思考与杂记",
};

export default async function EssayPage({ params: routeParams, searchParams: queryParams }: { params: Promise<{ username: string }>; searchParams: Promise<{ page?: string }> }) {
  const params = await routeParams;
  const searchParams = await queryParams;
  const user = await getSiteUser(params.username);
  if (!user) notFound();

  const where = { type: "ESSAY", status: "PUBLISHED", publishedAt: { lte: new Date() }, authorId: user.id } as const;
  const total = await prisma.post.count({ where });
  const requested = Number(searchParams.page);
  const { page, totalPages } = getPagination(total, Number.isSafeInteger(requested) ? requested : 1, 10);
  const essays = await prisma.post.findMany({
    where,
    orderBy: [{ publishedAt: "desc" }, { id: "desc" }],
    skip: (page - 1) * 10,
    take: 10,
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

  return (
    <div className="flex flex-col gap-10">
      <CollectionHeader section="essay" ownerId={user.id} description={`随笔与思考 · 共 ${total} 篇`} />

      {essays.length === 0 ? (
        <EmptyState title="暂无杂谈" />
      ) : (
        <div className="flex flex-col divide-y divide-border border-y border-border">
          {toPostListItems(essays).map((essay, i) => (
            <PostCard
              key={essay.id}
              post={essay}
              hrefPrefix={`/u/${user.username}/essay`}
              index={(page - 1) * 10 + i}
            />
          ))}
        </div>
      )}
      <Pagination currentPage={page} totalPages={totalPages} basePath={`/u/${user.username}/essay`} />
    </div>
  );
}
