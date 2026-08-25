import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSiteUser } from "@/lib/site";
import { getPagination } from "@/lib/utils";
import { LivingSeal } from "@/components/brand/living-seal";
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
        id: true, title: true, slug: true, excerpt: true, coverImage: true,
        views: true, publishedAt: true, content: true,
        category: { select: { name: true, slug: true } },
        tags: { select: { tag: { select: { name: true, slug: true } } } },
      },
    }),
  ]);

  const pagination = getPagination(total, page, PAGE_SIZE);
  const basePath = `/u/${user.username}`;
  const latest = posts[0]?.slug;
  const viewAllHref = latest ? `${basePath}/blog/${latest}` : basePath;

  return (
    <div className="flex flex-col gap-12">
      {/* ===== 身份首屏 ===== */}
      <section className="reveal-on-scroll border-b border-border pb-12 pt-6">
        <div className="flex items-start justify-between gap-8">
          <div className="max-w-2xl">
            <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">{user.name}</h1>
            {user.bio && (
              <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-muted-foreground">
                {user.bio}
              </p>
            )}
            <div className="mt-7 flex items-center gap-5">
              <Link
                href={viewAllHref}
                className="group inline-flex items-center gap-1.5 text-sm font-medium text-primary"
              >
                <span className="border-b-2 border-primary pb-0.5 transition-all duration-300 group-hover:pr-1">
                  阅读最新
                </span>
                <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5" />
              </Link>
              <Link
                href={`${basePath}/about`}
                className="text-sm text-muted-foreground transition-colors hover:text-foreground"
              >
                关于我
              </Link>
            </div>
          </div>
          <div className="hidden shrink-0 pt-1 sm:block">
            <LivingSeal name={user.name} size={76} />
          </div>
        </div>
      </section>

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
    </div>
  );
}