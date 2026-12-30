import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSiteUser } from "@/lib/site";
import { parseStringArray } from "@/lib/utils";
import { PageHeader } from "@/components/public/page-header";
import { NoteTimeline } from "@/components/public/note-timeline";
import { EmptyState } from "@/components/ui/empty-state";
import type { NoteListItem } from "@/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "说说", description: "碎碎念与日常" };

export default async function NotePage({ params: routeParams }: { params: Promise<{ username: string }> }) {
  const params = await routeParams;
  const user = await getSiteUser(params.username);
  if (!user) notFound();

  const rows = await prisma.note.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
  });

  const notes: NoteListItem[] = rows.map((row) => ({
    id: row.id,
    content: row.content,
    images: parseStringArray(row.images),
    mood: row.mood,
    likes: row.likes,
    createdAt: row.createdAt,
  }));

  return (
    <div className="flex flex-col gap-10">
      <PageHeader title="说说" description={`共 ${notes.length} 条碎碎念，随写随贴`} />

      {notes.length === 0 ? (
        <EmptyState title="还没有说说" description="第一句碎碎念，还等着落笔" />
      ) : (
        <NoteTimeline notes={notes} />
      )}
    </div>
  );
}
