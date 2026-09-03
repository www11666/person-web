import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSiteUser } from "@/lib/site";
import { PageHeader } from "@/components/public/page-header";
import { QuShuiIndex, type QuShuiSlip } from "@/components/public/qu-shui";
import { tuneProviderOf } from "@/lib/music";
import { EmptyState } from "@/components/ui/empty-state";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "曲水",
  description: "曲目签顺流而下：题名、艺人与一句按语，官方外链可听",
};

export default async function MusicPage({ params }: { params: { username: string } }) {
  const user = await getSiteUser(params.username);
  if (!user) notFound();

  const tunes = await prisma.tune.findMany({
    where: { userId: user.id },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    select: { id: true, title: true, artist: true, note: true, link: true, cover: true, embedUrl: true },
  });

  /* provider 由 embedUrl 前缀单一判定（DB 字段留给后续后台校验用） */
  const slips: QuShuiSlip[] = tunes.map((t) => ({
    id: t.id,
    title: t.title,
    artist: t.artist,
    note: t.note,
    link: t.link,
    cover: t.cover,
    provider: tuneProviderOf(t.embedUrl),
    embedUrl: t.embedUrl,
  }));

  return (
    <div className="flex flex-col gap-10">
      <PageHeader title="曲水" description={`共 ${slips.length} 签，顺流而下`} />

      {slips.length === 0 ? (
        <EmptyState title="曲水未盈" description="还没有收曲目签" />
      ) : (
        <QuShuiIndex slips={slips} />
      )}
    </div>
  );
}
