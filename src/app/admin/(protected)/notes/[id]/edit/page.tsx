import { PublicShareControl } from "@/components/admin/public-share-control";
import { notFound } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { parseStringArray } from "@/lib/utils";
import { NoteForm } from "@/components/admin/note-form";
import type { NoteListItem } from "@/types";

export const metadata = { title: "编辑说说" };

export default async function EditNotePage({ params: routeParams }: { params: Promise<{ id: string }> }) {
  const params = await routeParams;
  const session = await getServerSession(authOptions);
  if (!session) notFound();

  const note = await prisma.note.findFirst({
    include: { publicShare: { select: { token: true } } },
    where: { id: params.id, userId: session.user.id },
  });
  if (!note) notFound();

  const formNote: NoteListItem = { ...note, images: parseStringArray(note.images) };
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold tracking-tight">编辑说说</h1>
      <NoteForm note={formNote} />
      {note.userId === session.user.id && <PublicShareControl kind="note" id={note.id} token={note.publicShare?.token ?? null} />}
    </div>
  );
}
