import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getLatestPublishedAt, getSiteUser } from "@/lib/site";
import { WALLPAPER_PREF_SCRIPT } from "@/lib/wallpaper-pref";
import { fnv1a } from "@/lib/seed";
import { SeedProvider } from "@/components/brand/seed-context";
import { SiteSkin } from "@/components/brand/site-skin";
import { SiteBackground } from "@/components/public/site-background";
import { Header } from "@/components/public/header";
import { Footer } from "@/components/public/footer";
import { MusicPlayer } from "@/components/public/music-player";
import { isPlatformPage, tuneProviderOf } from "@/lib/music";

/** 内容种子 = 用户名 + 最近一篇已发布内容的发布时间（ISO）。内容更新即换印。 */
async function computeSiteSeed(
  userId: string,
  username: string,
): Promise<{ baseSeed: number; latestPublishedAt: string | null }> {
  // getLatestPublishedAt 带请求级缓存：与名帖统计等共用同一次查询
  const latest = await getLatestPublishedAt(userId);
  return {
    baseSeed: fnv1a(`${username}:${latest?.toISOString() ?? ""}`),
    latestPublishedAt: latest?.toISOString() ?? null,
  };
}

export default async function SiteLayout({
  children,
  params: routeParams,
}: Readonly<{
  children: React.ReactNode;
  params: Promise<{ username: string }>;
}>) {
  const params = await routeParams;
  const user = await getSiteUser(params.username);
  if (!user) notFound();

  const { baseSeed, latestPublishedAt } = await computeSiteSeed(user.id, params.username);

  // 随机壁纸：取全部启用项，服务端随机定首张（SSR 直出 + hydration 一致），客户端定时轮换
  const [wallpapers, tracks] = await Promise.all([prisma.wallpaper.findMany({
    where: { userId: user.id, enabled: true },
    select: { type: true, src: true, poster: true },
    orderBy: { createdAt: "desc" },
  }), prisma.track.findMany({
    where: { userId: user.id },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    select: { id: true, title: true, artist: true, src: true },
  })]);

  return (
    <SeedProvider baseSeed={baseSeed}>
      {/* 首帧绘制前挂好 wp-off 类：已关闭壁纸的访客硬刷新时不闪现（同步脚本，先于壁纸 DOM） */}
      <script dangerouslySetInnerHTML={{ __html: WALLPAPER_PREF_SCRIPT }} />
      <SiteSkin>
        <MusicPlayer key={user.id} tracks={tracks.filter(track => tuneProviderOf(track.src) === "none" && !isPlatformPage(track.src))}>
          <SiteBackground
            wallpapers={wallpapers}
            initialIndex={wallpapers.length ? Math.floor(Math.random() * wallpapers.length) : 0}
          />
          <div aria-hidden="true" className="grain-overlay" />
          <div className="relative flex min-h-screen flex-col">
            <Header user={user} hasWallpaper={wallpapers.length > 0} />
            <main className="site-reading-surface mx-auto w-full max-w-5xl flex-1 px-4 py-12 sm:px-6 sm:py-16">{children}</main>
            <Footer latestPublishedAt={latestPublishedAt} />
          </div>
        </MusicPlayer>
      </SiteSkin>
    </SeedProvider>
  );
}
