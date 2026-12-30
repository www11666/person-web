import { prisma } from "@/lib/prisma";

export type TrashKind = "post" | "note" | "project";

export function setContentTrashed(kind: TrashKind, id: string, userId: string, trashed: boolean) {
  const deletedAt = trashed ? null : { not: null };
  const data = { deletedAt: trashed ? new Date() : null };
  return prisma.$transaction(async tx => {
    const result = kind === "post"
      ? await tx.post.updateMany({ where: { id, authorId: userId, deletedAt }, data })
      : kind === "note"
        ? await tx.note.updateMany({ where: { id, userId, deletedAt }, data })
        : await tx.project.updateMany({ where: { id, userId, deletedAt }, data });
    if (!result.count) return false;

    const share = kind === "post" ? { postId: id } : kind === "note" ? { noteId: id } : { projectId: id };
    await tx.publicShare.deleteMany({ where: share });
    return true;
  }, { isolationLevel: "Serializable" });
}
