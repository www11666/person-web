import { notFound } from "next/navigation";
import { requireUser } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { TrackForm } from "@/components/admin/track-form";
import type { TrackListItem } from "@/types";

export const metadata = { title: "编辑歌曲" };

export default async function EditTrackPage({ params: routeParams }: { params: Promise<{ id: string }> }) {
  const params = await routeParams;
  const session = await requireUser();
  if (!session) notFound();

  const track = await prisma.track.findFirst({
    where: { id: params.id, userId: session.user.id },
  });
  if (!track) notFound();

  const formTrack: TrackListItem = {
    id: track.id,
    title: track.title,
    artist: track.artist,
    note: track.note,
    album: track.album,
    cover: track.cover,
    src: track.src,
    sourceType: track.sourceType,
    duration: track.duration,
    sortOrder: track.sortOrder,
    createdAt: track.createdAt,
  };

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold tracking-tight">编辑歌曲</h1>
      <TrackForm track={formTrack} />
    </div>
  );
}
