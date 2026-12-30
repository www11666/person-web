import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSiteUser, toPostListItems } from "@/lib/site";
import { getPagination } from "@/lib/utils";
import { PostCard } from "@/components/public/post-card";
import { PageHeader } from "@/components/public/page-header";
import { Pagination } from "@/components/public/pagination";
import { EmptyState } from "@/components/ui/empty-state";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 9;

export async function generateMetadata({
  params: routeParams,
}: {
  params: Promise<{ username: string; slug: string }>;
}): Promise<Metadata> {
  const params = await routeParams;
  const user = await getSiteUser(params.username);
  if (!user) return { title: "标签不存在" };

  const tag = await prisma.tag.findFirst({ where: { slug: params.slug, userId: user.id } });
  if (!tag) return { title: "标签不存在" };
  return {
    title: `标签：${tag.name}`,
    description: `查看标签「${tag.name}」下的文章`,
  };
}

export default async function TagPage({
  params: routeParams,
  searchParams: queryParams,
}: {
  params: Promise<{ username: string; slug: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const params = await routeParams;
  const searchParams = await queryParams;
  const user = await getSiteUser(params.username);
  if (!user) notFound();

  const tag = await prisma.tag.findFirst({ where: { slug: params.slug, userId: user.id } });
  if (!tag) notFound();

  const rawPage = Number(searchParams.page);
  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;

  const where = {
    status: "PUBLISHED" as const,
    publishedAt: { lte: new Date() },
    authorId: user.id,
    tags: { some: { tagId: tag.id } },
  };

  const total = await prisma.post.count({ where });
  const pagination = getPagination(total, page, PAGE_SIZE);

  const posts = await prisma.post.findMany({
    where,
    orderBy: { publishedAt: "desc" },
    skip: (pagination.page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
    select: {
      id: true,
      type: true,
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
      <Link href={`/u/${user.username}/tag`} className="self-start text-sm text-primary">← 全部标签</Link>
      <PageHeader
        title={
          <>
            标签：<span className="text-primary">{tag.name}</span>
          </>
        }
      />
      <p className="flex items-center gap-2 font-mono text-xs text-muted-foreground">
        共 <span className="tabular text-foreground">{total}</span> 篇内容
      </p>

      {posts.length === 0 ? (
        <EmptyState title="该标签下暂无文章" />
      ) : (
        <div className="flex flex-col divide-y divide-border border-y border-border">
          {toPostListItems(posts).map((post, i) => (
            <PostCard key={post.id} post={post} hrefPrefix={`/u/${user.username}/${post.type === "ESSAY" ? "essay" : "blog"}`} index={i} />
          ))}
        </div>
      )}

      <Pagination
        currentPage={pagination.page}
        totalPages={pagination.totalPages}
        basePath={`/u/${user.username}/tag/${tag.slug}`}
      />
    </div>
  );
}
