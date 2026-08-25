import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSiteUser } from "@/lib/site";
import { parseStringArray, formatDate } from "@/lib/utils";
import { MarkdownRenderer } from "@/components/public/markdown-renderer";
import { PageHeader } from "@/components/public/page-header";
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
    <div className="flex flex-col gap-10">
      <PageHeader title="说说" description="碎碎念与日常记录" />

      {notes.length === 0 ? (
        <EmptyState title="还没有说说" />
      ) : (
        <div className="flex flex-col divide-y divide-border border-y border-border">
          {notes.map((note) => {
            const images = parseStringArray(note.images);
            return (
              <div key={note.id} className="py-6">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  {note.mood && (
                    <Badge variant="secondary" className="px-2 py-0.5 text-[11px]">
                      {note.mood}
                    </Badge>
                  )}
                  <span className="tabular font-mono text-xs text-muted-foreground">
                    {formatDate(note.createdAt)}
                  </span>
                </div>
                <div className="mt-3 max-w-2xl text-[15px]">
                  <MarkdownRenderer content={note.content} />
                </div>
                {images.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {images.map((src, i) => (
                      <div
                        key={i}
                        className="relative h-24 w-24 overflow-hidden rounded-md border border-border"
                      >
                        <Image src={src} alt={`图片 ${i + 1}`} fill sizes="96px" className="object-cover" />
                      </div>
                    ))}
                  </div>
                )}
                <div className="mt-4">
                  <NoteLikeButton noteId={note.id} initialLikes={note.likes} />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
