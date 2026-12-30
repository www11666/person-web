import Link from "next/link";
import { notFound } from "next/navigation";
import { ProjectLedger } from "@/components/public/project-ledger";
import { parseStringArray } from "@/lib/utils";
import { prisma } from "@/lib/prisma";
import { getSiteUser, getSitePlateStats, toPostListItems } from "@/lib/site";
import { IdentityPlate } from "@/components/public/identity-plate";
import { RecentArticles } from "@/components/public/recent-articles";
import { PhotoGallery } from "@/components/public/photo-gallery";
import { EmptyState } from "@/components/ui/empty-state";
import { requireUser } from "@/lib/api";

export const dynamic = "force-dynamic";

/** 首页只展示最新一叠，翻页职责交给归档页 */
const RECENT_POST_LIMIT = 8;

export default async function SiteHomePage({
  params: routeParams,
}: {
  params: Promise<{ username: string }>;
}) {
  const params = await routeParams;
  const user = await getSiteUser(params.username);
  if (!user) notFound();

  const basePath = `/u/${user.username}`;
  const baseWhere = {
    authorId: user.id,
    status: "PUBLISHED" as const,
    publishedAt: { lte: new Date() },
  };
  const [postRows, stats, photos, projects, session] = await Promise.all([
    prisma.post.findMany({
      where: { type: "POST", ...baseWhere },
      orderBy: { publishedAt: "desc" },
      take: RECENT_POST_LIMIT,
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
    prisma.project.findMany({
      where: { userId: user.id },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
      take: 3,
      select: { id: true, title: true, description: true, tags: true, coverImage: true, link: true, repo: true },
    }),
    requireUser(),
  ]);

  const carouselItems = photos.map((p) => ({ image: p.src, alt: p.alt }));

  const posts = toPostListItems(postRows);

  return (
    <div className="site-home-content flex flex-col gap-20 sm:gap-24">
      {/* ===== 名帖首屏 ===== */}
      <IdentityPlate
        user={user}
        stats={stats}
        variant="hero"
        showNoteShortcut={session?.user.id === user.id}
        basePath={basePath}
        fillSrc={photos[0]?.src ?? null}
      />

      {projects.length > 0 && (
        <section aria-labelledby="home-projects" className="wallpaper-section flex flex-col gap-6 reveal-on-scroll">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 id="home-projects" className="font-display text-2xl font-medium sm:text-3xl">我做的作品</h2>
            </div>
            <Link href={`${basePath}/project`} className="text-sm text-muted-foreground underline-accent">全部项目 →</Link>
          </div>
          <ProjectLedger projects={projects.map(project => ({
            ...project,
            tags: parseStringArray(project.tags),
            detailHref: `${basePath}/project/${project.id}`,
          }))} />
        </section>
      )}

      <section aria-labelledby="recent-articles" className="wallpaper-section space-y-6">
        <div className="flex items-baseline justify-between gap-4 border-b border-border pb-4">
          <h2 id="recent-articles" className="font-display text-2xl font-medium sm:text-3xl">最近文章</h2>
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
          <RecentArticles posts={posts} postHrefPrefix={`${basePath}/blog`} />
        )}
      </section>
      {/* ===== 影像（照片排检） ===== */}
      {carouselItems.length > 0 && (
        <section className="wallpaper-section flex flex-col gap-6 reveal-on-scroll">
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
            <PhotoGallery items={carouselItems} />
          </div>
        </section>
      )}

    </div>
  );
}
