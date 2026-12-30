"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { X } from "lucide-react";
import { MarkdownRenderer } from "@/components/public/markdown-renderer";
import { Toc } from "@/components/public/toc";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn, estimateReadingTime, formatDate } from "@/lib/utils";
import type { PostType, TocItem } from "@/types";

const headingIdPrefix = "publish-preview-heading-";

export interface PostPreviewSnapshot {
  title: string;
  excerpt: string;
  content: string;
  coverImage: string;
  publishedAt: string;
  category: string | undefined;
  tags: Array<{ name: string; slug: string }>;
}

export function PostPublishPreview({
  snapshot,
  type,
  onClose,
}: {
  snapshot: PostPreviewSnapshot;
  type: PostType;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const markdownRef = useRef<HTMLDivElement>(null);
  const [headings, setHeadings] = useState<TocItem[]>([]);
  const title = snapshot.title || "未命名内容";

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  useEffect(() => {
    const nodes = markdownRef.current?.querySelectorAll<HTMLHeadingElement>("h1[id], h2[id], h3[id], h4[id], h5[id], h6[id]");
    if (!nodes) return;
    setHeadings(Array.from(nodes, (heading) => ({
      level: Number(heading.tagName.slice(1)),
      text: heading.textContent ?? "",
      slug: heading.id,
    })));
  }, [snapshot.content]);

  function handleAnchor(event: MouseEvent<HTMLDialogElement>) {
    if (!(event.target instanceof Element)) return;
    const href = event.target.closest("a")?.getAttribute("href");
    if (!href?.startsWith("#") || href === "#") return;

    let id = href.slice(1);
    try {
      id = decodeURIComponent(id);
    } catch {
      // Unescaped percent signs can occur in literal heading IDs.
    }
    const dialog = event.currentTarget;
    const destination = dialog.querySelector(`#${CSS.escape(id)}`)
      ?? dialog.querySelector(`#${CSS.escape(`${headingIdPrefix}${id}`)}`);
    if (!destination) return;

    event.preventDefault();
    destination.scrollIntoView({ block: "start" });
  }

  return createPortal(
    <dialog
      ref={dialogRef}
      aria-labelledby="publish-preview-label"
      onClose={onClose}
      onClick={handleAnchor}
      onKeyDown={(event) => event.stopPropagation()}
      className="m-0 h-[100dvh] max-h-none w-full max-w-none overflow-y-auto overscroll-contain bg-background p-0 text-foreground"
    >
      <div className="sticky top-0 z-10 border-b border-border bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-6">
          <p id="publish-preview-label" className="text-sm font-medium">
            {type === "ESSAY" ? "杂谈" : "文章"}发布预览
            <span className="ml-3 text-xs font-normal text-muted-foreground">仅站主可见</span>
          </p>
          <Button type="button" variant="outline" size="sm" autoFocus onClick={() => dialogRef.current?.close()}>
            <X className="h-4 w-4" aria-hidden="true" />
            返回编辑
          </Button>
        </div>
      </div>

      <div className="site-reading-surface mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-16">
        <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_220px]">
          <article className="min-w-0">
            <header className="mb-10 flex flex-col gap-4">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[13px] text-muted-foreground">
                {snapshot.category && <Badge variant="secondary" className="px-2 py-0.5 text-[11px]">{snapshot.category}</Badge>}
                <span className="tabular">{formatDate(snapshot.publishedAt)}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular">约 {estimateReadingTime(snapshot.content)} 分钟</span>
              </div>
              <h1 className="break-words text-[2rem] font-bold leading-tight tracking-tight sm:text-[2.75rem] sm:leading-[1.15]">{title}</h1>
              {snapshot.excerpt && <p className="max-w-2xl text-lg leading-relaxed text-muted-foreground">{snapshot.excerpt}</p>}
              {snapshot.tags.length > 0 && (
                <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-[13px] text-muted-foreground">
                  {snapshot.tags.map((tag) => <span key={tag.slug}>#{tag.name}</span>)}
                </div>
              )}
            </header>

            {snapshot.coverImage && (
              <div className={cn("relative mb-10 aspect-[16/9] w-full overflow-hidden border border-border", type === "ESSAY" ? "rounded-md" : "rounded-lg")}>
                <Image src={snapshot.coverImage} alt={title} fill sizes="(min-width: 1024px) 720px, 100vw" className="object-cover" />
              </div>
            )}

            {headings.length > 0 && (
              <details className="mb-8 rounded-md border border-border p-3 text-sm text-muted-foreground xl:hidden">
                <summary className="cursor-pointer">目录</summary>
                <div className="mt-3"><Toc items={headings} /></div>
              </details>
            )}
            <div ref={markdownRef}>
              {snapshot.content.trim() ? (
                <MarkdownRenderer content={snapshot.content} headingIdPrefix={headingIdPrefix} />
              ) : (
                <p className="text-sm text-muted-foreground">尚未填写正文</p>
              )}
            </div>
          </article>

          {headings.length > 0 && <aside className="hidden xl:block"><Toc items={headings} /></aside>}
        </div>
      </div>
    </dialog>,
    document.body,
  );
}
