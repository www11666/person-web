import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/api";
import { formatDate } from "@/lib/utils";
import { RestoreContentButton } from "@/components/admin/restore-content-button";

export const metadata = { title: "回收站" };

export default async function TrashPage() {
  const session = await requireUser();
  if (!session) redirect("/login");
  const userId = session.user.id;
  const deletedAt = { not: null };
  const [posts, notes, projects] = await Promise.all([
    prisma.post.findMany({ where: { authorId: userId, deletedAt }, select: { id: true, title: true, type: true, deletedAt: true } }),
    prisma.note.findMany({ where: { userId, deletedAt }, select: { id: true, content: true, deletedAt: true } }),
    prisma.project.findMany({ where: { userId, deletedAt }, select: { id: true, title: true, deletedAt: true } }),
  ]);
  const items = [
    ...posts.map(post => ({ ...post, kind: "post" as const, label: post.type === "ESSAY" ? "杂谈" : "文章" })),
    ...notes.map(note => ({ ...note, title: note.content.slice(0, 80), kind: "note" as const, label: "说说" })),
    ...projects.map(project => ({ ...project, kind: "project" as const, label: "项目" })),
  ].sort((a, b) => (b.deletedAt?.getTime() ?? 0) - (a.deletedAt?.getTime() ?? 0));

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <h1 className="text-2xl font-semibold">回收站</h1>
      {items.length ? (
        <>
          <p className="text-sm text-muted-foreground">恢复后回到原来的发布状态。需要对外分享时，请重新生成链接。</p>
          <ul className="divide-y divide-border rounded-xl border border-border bg-card">
            {items.map(item => (
              <li className="flex items-center justify-between gap-4 p-4" key={`${item.kind}-${item.id}`}>
                <div className="min-w-0">
                  <p className="break-words font-medium">{item.title}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{item.label} · {item.deletedAt && formatDate(item.deletedAt)}</p>
                </div>
                <RestoreContentButton kind={item.kind} id={item.id} title={item.title} />
              </li>
            ))}
          </ul>
        </>
      ) : <p className="rounded-xl border border-border p-5 text-sm text-muted-foreground">回收站为空</p>}
    </div>
  );
}
