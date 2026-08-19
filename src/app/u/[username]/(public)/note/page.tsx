import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSiteUser } from "@/lib/site";
import { parseStringArray, formatDate } from "@/lib/utils";
import { MarkdownRenderer } from "@/components/public/markdown-renderer";
import { NoteLikeButton } from "@/components/public/note-like-button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "说说", description: "碎碎念与日常" };

export default async function NotePage({ params }: { params: { username: string } }) {
  const user = await getSiteUser(params.username);
  if (!user) notFound();

  const notes = await prisma.note.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2 py-4">
        <h1 className="text-3xl font-bold tracking-tight">说说</h1>
        <p className="text-muted-foreground">碎碎念与日常记录</p>
      </header>

      {notes.length === 0 ? (
        <EmptyState title="还没有说说" />
      ) : (
        <ul className="relative flex flex-col gap-6 border-l border-border pl-6">
          {notes.map((note) => {
            const images = parseStringArray(note.images);
            return (
              <li key={note.id} className="relative">
                <span className="absolute -left-[30px] top-2 h-3 w-3 rounded-full border-2 border-primary bg-background" />
                <div className="rounded-xl border border-border bg-card p-5">
                  {note.mood && <Badge variant="secondary" className="mb-2">{note.mood}</Badge>}
                  <div className="text-sm text-foreground">
                    <MarkdownRenderer content={note.content} />
                  </div>
                  {images.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {images.map((src, i) => (
                        <div key={i} className="relative h-24 w-24 overflow-hidden rounded-md border border-border">
                          <Image src={src} alt={`图片 ${i + 1}`} fill sizes="96px" className="object-cover" />
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="mt-3 flex items-center justify-between">
                    <span className="font-mono text-xs text-muted-foreground">{formatDate(note.createdAt)}</span>
                    <NoteLikeButton noteId={note.id} initialLikes={note.likes} />
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
