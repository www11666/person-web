"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useSeed } from "@/components/brand/seed-context";
import { photoOrder } from "@/lib/seed";
import { photoWall } from "@/config/site-widgets";
import { cn } from "@/lib/utils";

/**
 * 片刻 · Moments：照片墙（非对称拼贴 + 灯箱）。
 * 排布顺序由种子确定性重排——同批照片，每次访问换位，与「活」同源。
 * 灯箱：方向键 / Esc / 点击遮罩关闭，打开时锁 body 滚动。
 */
export function PhotoWall() {
  const { seed } = useSeed();
  const [open, setOpen] = useState<number | null>(null);
  const photos = photoOrder(seed, photoWall.length).map((i) => photoWall[i]);

  // 灯箱键控 + body 滚动锁
  useEffect(() => {
    if (open === null) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(null);
      if (event.key === "ArrowRight")
        setOpen((v) => (v === null ? v : (v + 1) % photos.length));
      if (event.key === "ArrowLeft")
        setOpen((v) => (v === null ? v : (v - 1 + photos.length) % photos.length));
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, photos.length]);

  if (photoWall.length === 0) return null;

  return (
    <section aria-label="照片墙" className="flex flex-col gap-6">
      <div className="flex items-baseline justify-between">
        <h2 className="font-mono text-[11px] uppercase tracking-[0.25em] text-muted-foreground">
          片刻 · Moments
        </h2>
        <span className="font-mono text-[11px] tabular-nums text-muted-foreground/70">
          {photoWall.length} 帧
        </span>
      </div>

      <ul className="grid grid-cols-2 gap-2 md:grid-cols-4">
        {photos.map((photo, i) => (
          <li
            key={i}
            className={cn(
              "group relative overflow-hidden rounded-md border border-border bg-muted",
              i === 1 && "col-span-2 row-span-2",
              i % 3 === 0 ? "aspect-square" : "aspect-[4/3]"
            )}
          >
            <button
              type="button"
              onClick={() => setOpen(i)}
              aria-label={`查看照片：${photo.alt}`}
              className="block h-full w-full cursor-zoom-in text-left"
            >
              <Image
                src={photo.src}
                alt={photo.alt}
                fill
                unoptimized
                sizes="(max-width: 768px) 50vw, 25vw"
                className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
              />
              <span className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between bg-gradient-to-t from-foreground/25 to-transparent p-2 opacity-0 transition-opacity duration-500 group-hover:opacity-100">
                <span className="text-xs text-foreground">{photo.caption ?? photo.alt}</span>
                {photo.month && (
                  <span className="font-mono text-[10px] tabular-nums text-foreground/80">
                    {photo.month}
                  </span>
                )}
              </span>
            </button>
          </li>
        ))}
      </ul>

      {open !== null && photos[open] && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`查看照片：${photos[open].alt}`}
          className="fixed inset-0 z-50 flex items-center justify-center gap-4 bg-background/85 p-4 backdrop-blur-sm"
          onClick={(event) => {
            if (event.target === event.currentTarget) setOpen(null);
          }}
        >
          <button
            type="button"
            aria-label="关闭"
            onClick={() => setOpen(null)}
            className="press absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-md border border-border bg-background text-muted-foreground transition-colors hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="上一张"
            onClick={() => setOpen((open - 1 + photos.length) % photos.length)}
            className="press hidden h-10 w-10 shrink-0 items-center justify-center rounded-md border border-border bg-background text-muted-foreground transition-colors hover:text-foreground sm:flex"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <figure className="flex max-h-[86vh] max-w-3xl flex-col items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element -- 灯箱内用原生 img，替换真实照片可改 Image */}
            <img
              src={photos[open].src}
              alt={photos[open].alt}
              className="max-h-[72vh] w-auto rounded-md border border-border object-contain"
            />
            <figcaption className="font-mono text-xs text-muted-foreground">
              {photos[open].caption ?? photos[open].alt}
              {photos[open].month ? ` · ${photos[open].month}` : ""}
            </figcaption>
          </figure>
          <button
            type="button"
            aria-label="下一张"
            onClick={() => setOpen((open + 1) % photos.length)}
            className="press hidden h-10 w-10 shrink-0 items-center justify-center rounded-md border border-border bg-background text-muted-foreground transition-colors hover:text-foreground sm:flex"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
      )}
    </section>
  );
}
