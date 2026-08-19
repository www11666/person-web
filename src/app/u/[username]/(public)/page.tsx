import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSiteUser } from "@/lib/site";
import { getPagination } from "@/lib/utils";
import { PostCard } from "@/components/public/post-card";
import { Pagination } from "@/components/public/pagination";
import { EmptyState } from "@/components/ui/empty-state";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 6;

export default async function SiteHomePage({
  params,
  searchParams,
}: {
  params: { username: string };
  searchParams: { page?: string };
}) {
  const user = await getSiteUser(params.username);
  if (!user) notFound();

  const rawPage = Number(searchParams.page);
  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;

  const baseWhere = {
    authorId: user.id,
    status: "PUBLISHED" as const,
    publishedAt: { not: null },
  };
  const [total, posts] = await Promise.all([
    prisma.post.count({ where: baseWhere }),
    prisma.post.findMany({
      where: { type: "POST", ...baseWhere },
      orderBy: { publishedAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true, title: true, slug: true, excerpt: true, content: true,
        coverImage: true, views: true, publishedAt: true,
        category: { select: { name: true, slug: true } },
        tags: { select: { tag: { select: { name: true, slug: true } } } },
      },
    }),
  ]);

  const pagination = getPagination(total, page, PAGE_SIZE);
  const basePath = `/u/${user.username}`;

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-2 py-6 text-center">
        <h1 className="font-mono text-3xl font-bold tracking-tight sm:text-4xl">{user.name}</h1>
        {user.bio && <p className="text-muted-foreground">{user.bio}</p>}
      </section>

      <section>
        {posts.length === 0 ? (
          <EmptyState title="暂无文章" description="作者还没有发布文章" />
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {posts.map((post) => (
              <PostCard key={post.id} post={post} hrefPrefix={`${basePath}/blog`} />
            ))}
          </div>
        )}
      </section>

      <Pagination currentPage={pagination.page} totalPages={pagination.totalPages} basePath={basePath} />
    </div>
  );
}
