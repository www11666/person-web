import type { Metadata } from "next";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSiteUser } from "@/lib/site";
import { CollectionHeader } from "@/components/public/collection-header";
import { QuShuiIndex, type QuShuiSlip } from "@/components/public/qu-shui";
import { SongCollector } from "@/components/public/song-collector";
import { normalizeMusicSource, trackToSlip } from "@/lib/music";
import { EmptyState } from "@/components/ui/empty-state";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "曲水",
  description: "曲目签顺流而下：题名、艺人与一句按语，官方外链可听",
};

export default async function MusicPage({ params: routeParams }: { params: Promise<{ username: string }> }) {
  const params = await routeParams;
  const user = await getSiteUser(params.username);
  if (!user) notFound();

  const session = await getServerSession(authOptions);
  const tracks = await prisma.track.findMany({
    where: { userId: user.id },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    select: { id: true, title: true, artist: true, note: true, cover: true, src: true },
  });

  const slips: QuShuiSlip[] = tracks.map(trackToSlip);

  return (
    <div className="flex flex-col gap-10">
      <CollectionHeader section="music" ownerId={user.id} description={`我的歌单 · 共 ${slips.length} 首`} />

      {session?.user.id === user.id && <SongCollector sources={tracks.map(track => normalizeMusicSource(track.src))} />}
      {slips.length === 0 ? (
        <EmptyState title="还没有收藏曲目" />
      ) : (
        <QuShuiIndex slips={slips} canEdit={session?.user?.id === user.id} />
      )}
    </div>
  );
}
