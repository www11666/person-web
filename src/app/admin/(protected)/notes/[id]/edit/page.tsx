import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { parseStringArray } from "@/lib/utils";
import { NoteForm } from "@/components/admin/note-form";
import type { NoteListItem } from "@/types";

export const metadata = { title: "编辑说说" };

export default async function EditNotePage({ params }: { params: { id: string } }) {
  const note = await prisma.note.findUnique({ where: { id: params.id } });
  if (!note) notFound();

  const formNote: NoteListItem = { ...note, images: parseStringArray(note.images) };
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold tracking-tight">编辑说说</h1>
      <NoteForm note={formNote} />
    </div>
  );
}
