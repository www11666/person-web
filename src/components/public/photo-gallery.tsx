"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import styles from "./photo-gallery.module.css";
import { ChevronLeft, ChevronRight, Expand, Pause, Play } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

const PhotoLightbox = dynamic(
  () => import("./photo-lightbox").then(module => module.PhotoLightbox),
  { ssr: false }
);

export function PhotoGallery({ items }: { items: { image: string; alt: string }[] }) {
  const [selected, setSelected] = useState(0);
  const [lightbox, setLightbox] = useState<number | null>(null);
  const frame = useRef<HTMLButtonElement>(null);
  const origin = useRef<DOMRect | null>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);
  const resolveOrigin = useCallback(() => frame.current?.getBoundingClientRect() ?? null, []);
  const active = Math.min(selected, items.length - 1);
  const item = items[active];
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(true);
  const [inView, setInView] = useState(false);
  const [pageVisible, setPageVisible] = useState(false);
  const previous = useRef<number | null>(null);
  const [direction, setDirection] = useState(1);
  const selectPhoto = useCallback((index: number, step?: number) => {
    if (index !== active) {
      const forward = (index - active + items.length) % items.length;
      setDirection(step ?? (forward <= items.length / 2 ? 1 : -1));
      previous.current = active;
      setSelected(index);
    }
  }, [active, items.length]);

  const hasItems = items.length > 0;
  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncMotion = () => setReducedMotion(preference.matches);
    const syncVisibility = () => setPageVisible(!document.hidden);
    syncMotion();
    syncVisibility();
    preference.addEventListener("change", syncMotion);
    document.addEventListener("visibilitychange", syncVisibility);
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.25 });
    if (frame.current) observer.observe(frame.current);
    return () => {
      observer.disconnect();
      preference.removeEventListener("change", syncMotion);
      document.removeEventListener("visibilitychange", syncVisibility);
    };
  }, [hasItems]);

  const cycling = !paused && !reducedMotion && inView && pageVisible && lightbox === null && items.length > 1;
  useEffect(() => {
    if (!cycling) return;
    const timer = window.setTimeout(() => selectPhoto((active + 1) % items.length), 5000);
    return () => window.clearTimeout(timer);
  }, [active, cycling, items.length, selectPhoto]);

  if (!item) return null;

  function move(delta: number) {
    setPaused(true);
    selectPhoto((active + delta + items.length) % items.length, delta);
  }

  return (
    <div role="region" aria-label="照片画廊" onKeyDown={event => {
      if (lightbox !== null || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
      event.preventDefault();
      move(event.key === "ArrowRight" ? 1 : -1);
    }}>
      <div className={`grid min-w-0 gap-3 ${items.length > 1 ? "sm:grid-cols-[minmax(0,1fr)_76px]" : ""}`}>
        <div className={styles.stage} data-floating={inView && pageVisible && !paused && lightbox === null}
          onPointerMove={event => {
            if (reducedMotion || event.pointerType !== "mouse") return;
            const stage = event.currentTarget;
            const bounds = stage.getBoundingClientRect();
            const x = (event.clientX - bounds.left) / bounds.width - 0.5;
            const y = (event.clientY - bounds.top) / bounds.height - 0.5;
            stage.style.setProperty("--tilt-x", `${-y * 4}deg`);
            stage.style.setProperty("--tilt-y", `${x * 5}deg`);
          }}
          onPointerLeave={event => {
            event.currentTarget.style.removeProperty("--tilt-x");
            event.currentTarget.style.removeProperty("--tilt-y");
          }}>
          <div aria-hidden="true" className={styles.sparkles} />
          <div className={styles.float}>
            <button type="button" ref={frame} data-direction={direction} aria-haspopup="dialog" aria-label={`查看大图：${item.alt || active + 1}`}
              className={`${styles.frame} group relative block aspect-[4/3] w-full touch-pan-y cursor-zoom-in overflow-hidden rounded-xl sm:aspect-[16/9]`}
              onTouchStart={event => {
                swiped.current = false;
                const point = event.touches[0];
                start.current = { x: point.clientX, y: point.clientY };
              }}
              onTouchCancel={() => { start.current = null; }}
              onTouchEnd={event => {
                if (!start.current) return;
                const point = event.changedTouches[0];
                const dx = point.clientX - start.current.x;
                const dy = point.clientY - start.current.y;
                start.current = null;
                if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
                  swiped.current = true;
                  move(dx < 0 ? 1 : -1);
                }
              }}
              onPointerDown={() => { swiped.current = false; }}
              onClick={event => {
                if (event.detail && swiped.current) return;
                origin.current = resolveOrigin();
                setLightbox(active);
              }}>
              {items.map((photo, index) => {
                const current = index === active;
                const adjacent = index === previous.current || index === (active + 1) % items.length;
                if (!current && !adjacent) return null;
                return <span key={photo.image + index} aria-hidden={!current}
                  className={`${styles.slide} ${current ? styles.current : index === previous.current ? styles.outgoing : ""} ${current && previous.current !== null ? styles.incoming : ""}`}>
                  <Image src={photo.image} alt={current ? photo.alt : ""} fill sizes="(min-width: 1024px) 840px, 92vw" className="object-contain" />
                </span>;
              })}
              <span className="absolute bottom-3 right-3 z-20 grid size-9 place-items-center rounded-full border border-white/60 bg-white/85 text-slate-700 shadow-sm"><Expand size={16} /></span>
            </button>
          </div>
        </div>
        {items.length > 1 && (
          <div aria-label="选择照片" className="flex gap-2 overflow-x-auto p-1 sm:relative sm:block sm:min-h-0">
            <div className="flex gap-2 sm:absolute sm:inset-0 sm:flex-col sm:overflow-auto sm:p-1">
              {items.map((photo, index) => (
                <button key={photo.image + index} type="button" aria-label={`查看第 ${index + 1} 张`} aria-current={active === index ? "true" : undefined}
                  onClick={() => { setPaused(true); selectPhoto(index); }}
                  className={`relative h-12 w-16 shrink-0 overflow-hidden rounded-md sm:w-full ${active === index ? "ring-2 ring-foreground ring-offset-2 ring-offset-background" : "opacity-75 hover:opacity-100"}`}>
                  <Image src={photo.image} alt="" fill sizes="72px" className="object-cover" />
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
      <div className="mt-4 flex items-start justify-between gap-3 border-t border-border pt-3">
        <p aria-live={cycling ? "off" : "polite"} className="flex min-w-0 flex-wrap items-baseline gap-x-4 gap-y-1 py-2">
          <span className="font-mono text-xs tabular-nums text-muted-foreground">{active + 1} / {items.length}</span>
          <span className="break-words text-sm leading-6">{item.alt}</span>
        </p>
        {items.length > 1 && <div className="flex shrink-0">
          {!reducedMotion && <button className="grid size-11 place-items-center rounded-full hover:bg-muted" type="button"
            aria-label={paused ? "继续自动轮播" : "暂停自动轮播"} title={paused ? "继续自动轮播" : "暂停自动轮播"}
            onClick={() => setPaused(value => !value)}>{paused ? <Play size={17} /> : <Pause size={17} />}</button>}
          <button className="grid size-11 place-items-center rounded-full hover:bg-muted" type="button" aria-label="上一张" onClick={() => move(-1)}><ChevronLeft size={20} /></button>
          <button className="grid size-11 place-items-center rounded-full hover:bg-muted" type="button" aria-label="下一张" onClick={() => move(1)}><ChevronRight size={20} /></button>
        </div>}
      </div>
      {lightbox !== null && <PhotoLightbox photos={items.map(photo => ({ src: photo.image, alt: photo.alt }))}
        startIndex={lightbox} originRect={origin.current} resolveOrigin={resolveOrigin} onNavigate={selectPhoto}
        onClose={() => { setLightbox(null); frame.current?.focus({ preventScroll: true }); }} />}
    </div>
  );
}
