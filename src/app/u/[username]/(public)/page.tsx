import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSiteUser, getSitePlateStats } from "@/lib/site";
import { getPagination } from "@/lib/utils";
import { IdentityPlate } from "@/components/public/identity-plate";
import { PostCard } from "@/components/public/post-card";
import { PhotoWall } from "@/components/public/photo-wall";
import { Pagination } from "@/components/public/pagination";
import { EmptyState } from "@/components/ui/empty-state";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 6;
const SITE_PATH = "/u/[username]";
export { SITE_PATH as config };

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

  const basePath = `/u/${user.username}`;
  const baseWhere = {
    authorId: user.id,
    status: "PUBLISHED" as const,
    publishedAt: { not: null },
  };
  const [total, posts, stats] = await Promise.all([
    prisma.post.count({ where: baseWhere }),
    prisma.post.findMany({
      where: { type: "POST", ...baseWhere },
      orderBy: { publishedAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true, title: true, slug: true, excerpt: true, coverImage: true,
        views: true, publishedAt: true, content: true,
        category: { select: { name: true, slug: true } },
        tags: { select: { tag: { select: { name: true, slug: true } } } },
      },
    }),
    getSitePlateStats(user.id),
  ]);

  const pagination = getPagination(total, page, PAGE_SIZE);

  return (
    <div className="flex flex-col gap-12">
      {/* ===== 名帖首屏 ===== */}
      <IdentityPlate user={user} stats={stats} variant="hero" basePath={basePath} />

      {/* ===== 最近文章（排检目录） ===== */}
      <section className="flex flex-col gap-6">
        <div className="flex items-center justify-between">
          <h2 className="font-mono text-[11px] uppercase tracking-[0.25em] text-muted-foreground">
            最近文章
          </h2>
          <Link
            href={`${basePath}/archive`}
            className="font-mono text-xs text-muted-foreground underline-accent"
          >
            全部归档 →
          </Link>
        </div>

        {posts.length === 0 ? (
          <EmptyState title="暂无文章" description="作者还没有发布文章" />
        ) : (
          <div className="flex flex-col divide-y divide-border border-y border-border">
            {posts.map((post) => (
              <PostCard key={post.id} post={post} hrefPrefix={`${basePath}/blog`} />
            ))}
          </div>
        )}

        <Pagination
          currentPage={pagination.page}
          totalPages={pagination.totalPages}
          basePath={basePath}
        />
      </section>

      {/* ===== 照片墙 ===== */}
      <PhotoWall />
    </div>
  );
}
