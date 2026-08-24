import { notFound } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { parseStringArray } from "@/lib/utils";
import { NoteForm } from "@/components/admin/note-form";
import type { NoteListItem } from "@/types";

export const metadata = { title: "编辑说说" };

export default async function EditNotePage({ params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) notFound();

  // 归属校验：USER 只能编辑自己的说说，ADMIN 可编辑任意说说
  const note = await prisma.note.findFirst({
    where:
      session.user.role === "ADMIN"
        ? { id: params.id }
        : { id: params.id, userId: session.user.id },
  });
  if (!note) notFound();

  const formNote: NoteListItem = { ...note, images: parseStringArray(note.images) };
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold tracking-tight">编辑说说</h1>
      <NoteForm note={formNote} />
    </div>
  );
}
