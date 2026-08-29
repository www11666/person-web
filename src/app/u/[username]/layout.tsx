import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSiteUser } from "@/lib/site";
import { fnv1a } from "@/lib/seed";
import { SeedProvider } from "@/components/brand/seed-context";
import { SiteSkin } from "@/components/brand/site-skin";
import { SiteBackground } from "@/components/public/site-background";
import { Header } from "@/components/public/header";
import { Footer } from "@/components/public/footer";
import { MusicPlayer } from "@/components/public/music-player";

/** 内容种子 = 用户名 + 最近一篇已发布内容的发布时间（ISO）。内容更新即换印。 */
async function computeSiteSeed(
  userId: string,
  username: string,
): Promise<{ baseSeed: number; latestPublishedAt: string | null }> {
  const latest = await prisma.post.findFirst({
    where: {
      authorId: userId,
      status: "PUBLISHED",
      publishedAt: { not: null },
    },
    orderBy: { publishedAt: "desc" },
    select: { publishedAt: true },
  });
  return {
    baseSeed: fnv1a(`${username}:${latest?.publishedAt?.toISOString() ?? ""}`),
    latestPublishedAt: latest?.publishedAt?.toISOString() ?? null,
  };
}

export default async function SiteLayout({
  children,
  params,
}: Readonly<{
  children: React.ReactNode;
  params: { username: string };
}>) {
  const user = await getSiteUser(params.username);
  if (!user) notFound();

  const { baseSeed, latestPublishedAt } = await computeSiteSeed(user.id, params.username);

  const wallpaper = await prisma.wallpaper.findFirst({
    where: { userId: user.id, enabled: true },
    select: { type: true, src: true, poster: true },
  });

  return (
    <SeedProvider baseSeed={baseSeed}>
      <SiteSkin>
        <SiteBackground wallpaper={wallpaper} />
        <div aria-hidden="true" className="grain-overlay" />
        <div className="relative flex min-h-screen flex-col">
          <Header user={user} />
          <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-12 sm:px-6 sm:py-16">{children}</main>
          <Footer user={user} latestPublishedAt={latestPublishedAt} />
        </div>
        <MusicPlayer username={params.username} />
      </SiteSkin>
    </SeedProvider>
  );
}
