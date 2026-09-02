import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSiteUser, getSitePlateStats, toPostListItems } from "@/lib/site";
import { IdentityPlate } from "@/components/public/identity-plate";
import { PostCarousel } from "@/components/public/post-carousel";
import { DepthCarousel } from "@/components/public/depth-carousel";
import { EmptyState } from "@/components/ui/empty-state";

export const dynamic = "force-dynamic";

/** 首页只展示最新一叠，翻页职责交给归档页 */
const DECK_SIZE = 8;

export default async function SiteHomePage({
  params,
}: {
  params: { username: string };
}) {
  const user = await getSiteUser(params.username);
  if (!user) notFound();

  const basePath = `/u/${user.username}`;
  const baseWhere = {
    authorId: user.id,
    status: "PUBLISHED" as const,
    publishedAt: { not: null },
  };
  const [postRows, stats, photos] = await Promise.all([
    prisma.post.findMany({
      where: { type: "POST", ...baseWhere },
      orderBy: { publishedAt: "desc" },
      take: DECK_SIZE,
      select: {
        id: true, title: true, slug: true, excerpt: true, coverImage: true,
        views: true, publishedAt: true, content: true,
        category: { select: { name: true, slug: true } },
        tags: { select: { tag: { select: { name: true, slug: true } } } },
      },
    }),
    getSitePlateStats(user.id),
    prisma.photo.findMany({
      where: { userId: user.id },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
      select: { src: true, alt: true },
    }),
  ]);

  const carouselItems = photos.map((p) => ({ image: p.src, alt: p.alt }));

  // 轮播是客户端组件：服务端算好阅读时长后剥离正文，避免整篇 markdown 进 RSC payload
  const posts = toPostListItems(postRows);

  return (
    <div className="flex flex-col gap-20 sm:gap-24">
      {/* ===== 名帖首屏 ===== */}
      <IdentityPlate
        user={user}
        stats={stats}
        variant="hero"
        basePath={basePath}
        fillSrc={photos[0]?.src ?? null}
      />

      {/* ===== 影像（照片排检） ===== */}
      {carouselItems.length > 0 && (
        <section className="flex flex-col gap-6 reveal-on-scroll">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2.5 font-mono text-[11px] uppercase tracking-[0.25em] text-muted-foreground">
              <span aria-hidden="true" className="h-1.5 w-1.5 bg-primary/75" />
              影像
            </h2>
            <span className="tabular font-mono text-xs text-muted-foreground">
              {String(carouselItems.length).padStart(2, "0")} 张
            </span>
          </div>
          <div className="mx-auto w-full max-w-5xl">
            <DepthCarousel
              items={carouselItems}
              radius={470}
              visibleCards={5}
              cardWidth={230}
              cardHeight={306}
              autoplay
              loop
            />
          </div>
        </section>
      )}

      {/* ===== 最近文章（排检目录） ===== */}
      <section className="flex flex-col gap-6 reveal-on-scroll">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2.5 font-mono text-[11px] uppercase tracking-[0.25em] text-muted-foreground">
            <span aria-hidden="true" className="h-1.5 w-1.5 bg-primary/75" />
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
          <PostCarousel posts={posts} postHrefPrefix={`${basePath}/blog`} />
        )}
      </section>
    </div>
  );
}
