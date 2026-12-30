import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { parseStringArray } from "@/lib/utils";
import { MarkdownRenderer } from "@/components/public/markdown-renderer";
import { ProjectCaseStudy } from "@/components/public/project-case-study";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "分享内容", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function SharedItemPage({ params: routeParams }: { params: Promise<{ token: string }> }) {
  const params = await routeParams;
  const share = await prisma.publicShare.findUnique({
    where: { token: params.token },
    include: {
      post: { select: { deletedAt: true, title: true, content: true, coverImage: true, publishedAt: true, status: true, author: { select: { name: true } } } },
      project: { include: { owner: { select: { username: true } } } },
      note: { select: { deletedAt: true, content: true, mood: true, images: true, owner: { select: { name: true } } } },
    },
  });
  if (!share || share.post?.deletedAt || share.note?.deletedAt || share.project?.deletedAt) notFound();
  if (share.project) {
    return <main className="mx-auto max-w-5xl px-5 py-12"><ProjectCaseStudy project={share.project} username={share.project.owner.username} /></main>;
  }
  const { post, note } = share;
  if (post && (post.status !== "PUBLISHED" || !post.publishedAt || post.publishedAt > new Date())) notFound();
  if (!post && !note) notFound();
  const images = note ? parseStringArray(note.images) : [];
  return (
    <main className="mx-auto max-w-3xl px-5 py-12">
      <article className="grid gap-6">
        <header>
          <p className="mb-2 text-sm text-muted-foreground">{post?.author.name ?? note?.owner.name}</p>
          <h1 className="break-words font-display text-3xl font-semibold">{post?.title ?? (note?.mood || "说说")}</h1>
        </header>
        {post?.coverImage && <ShareImage src={post.coverImage} alt="封面" />}
        <MarkdownRenderer content={post?.content ?? note?.content ?? ""} />
        {images.map((src, index) => <ShareImage key={index} src={src} alt={`配图 ${index + 1}`} />)}
      </article>
    </main>
  );
}

function ShareImage({ src, alt }: { src: string; alt: string }) {
  // Keep original media URLs, including external images used in historical notes.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} className="max-h-[75vh] max-w-full rounded-lg object-contain" />;
}
