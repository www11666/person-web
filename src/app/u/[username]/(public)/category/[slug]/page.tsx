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
  if (!user) return { title: "分类不存在" };

  const category = await prisma.category.findFirst({
    where: { slug: params.slug, userId: user.id },
  });
  if (!category) return { title: "分类不存在" };
  return {
    title: category.name,
    description: category.description ?? `查看分类「${category.name}」下的文章`,
  };
}

export default async function CategoryPage({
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

  const category = await prisma.category.findFirst({
    where: { slug: params.slug, userId: user.id },
    include: {
      _count: {
        select: {
          posts: { where: { deletedAt: null, type: "POST", status: "PUBLISHED", publishedAt: { lte: new Date() } } },
        },
      },
    },
  });

  if (!category) notFound();

  const rawPage = Number(searchParams.page);
  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;

  const total = category._count.posts;
  const pagination = getPagination(total, page, PAGE_SIZE);

  const posts = await prisma.post.findMany({
    where: {
      type: "POST",
      status: "PUBLISHED",
      publishedAt: { lte: new Date() },
      categoryId: category.id,
      authorId: user.id,
    },
    orderBy: { publishedAt: "desc" },
    skip: (pagination.page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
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
      <PageHeader
        title={category.name}
        description={category.description ?? "按分类浏览全部文章"}
      />

      <p className="flex items-center gap-2 font-mono text-xs text-muted-foreground">
        共 <span className="tabular text-foreground">{total}</span> 篇文章
      </p>

      {posts.length === 0 ? (
        <EmptyState title="该分类下暂无文章" />
      ) : (
        <div className="flex flex-col divide-y divide-border border-y border-border">
          {toPostListItems(posts).map((post, i) => (
            <PostCard key={post.id} post={post} hrefPrefix={`/u/${user.username}/blog`} index={i} />
          ))}
        </div>
      )}

      <Pagination
        currentPage={pagination.page}
        totalPages={pagination.totalPages}
        basePath={`/u/${user.username}/category/${category.slug}`}
      />
    </div>
  );
}
