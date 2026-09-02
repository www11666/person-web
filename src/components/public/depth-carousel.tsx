"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import dynamic from "next/dynamic";
import { cn } from "@/lib/utils";

// 灯箱近 800 行，仅在点击图片时才挂载——按需加载，不进首屏 chunk
const PhotoLightbox = dynamic(
  () => import("@/components/public/photo-lightbox").then((m) => m.PhotoLightbox),
  { ssr: false }
);

export interface DepthCarouselItem {
  image: string;
  alt: string;
}

/** 透视距离与 stage 内 style 保持一致 */
const PERSPECTIVE = 1200;
/** 半径收缩下限：再小侧卡就完全侧对、失去纵深 */
const MIN_RADIUS = 120;

/** diff=k 卡片的横向外缘偏移（含透视放大，忽略 ≤1 的 scale 收缩，偏保守） */
function outerEdgeOffset(
  radius: number,
  k: number,
  arc: number,
  cardWidth: number
): number {
  const z = radius * Math.cos(k * arc);
  const magnify = PERSPECTIVE / Math.max(PERSPECTIVE - z, 1);
  return (radius * Math.sin(k * arc) + (cardWidth / 2) * Math.cos(k * arc)) * magnify;
}

export interface FitGeometry {
  radius: number;
  visibleCards: number;
  arc: number;
}

/**
 * 按容器宽度收缩圆环几何：半径从基准往下二分，
 * 最小半径仍放不下时逐级减少可见卡数（5 → 3 → 1）。
 * 保证最外层可见卡片不溢出容器——否则侧卡会被视口裁成残条、
 * 盖住标题与计数点。
 */
export function computeFitGeometry(
  containerW: number,
  len: number,
  cardWidth: number,
  baseRadius: number,
  baseVisible: number
): FitGeometry {
  const base = {
    arc: Math.min(360 / Math.max(len, baseVisible + 1), 32),
    radius: baseRadius,
    visibleCards: baseVisible,
  };
  if (containerW <= 0 || len === 0) return base;

  const halfW = containerW / 2 - 8;
  for (
    let visible = Math.min(baseVisible, len);
    visible >= 1;
    visible -= 2
  ) {
    const k = Math.min(Math.floor(visible / 2), Math.floor(len / 2));
    if (k === 0) return base;

    let lo = MIN_RADIUS;
    let hi = Math.min(baseRadius, PERSPECTIVE - 80);
    if (outerEdgeOffset(lo, k, base.arc, cardWidth) > halfW) continue;
    while (hi - lo > 4) {
      const mid = (lo + hi) / 2;
      if (outerEdgeOffset(mid, k, base.arc, cardWidth) <= halfW) lo = mid;
      else hi = mid;
    }
    return { arc: base.arc, radius: lo, visibleCards: visible };
  }
  return { ...base, radius: MIN_RADIUS, visibleCards: 1 };
}

interface DepthCarouselProps {
  items: DepthCarouselItem[];
  /** 圆环半径（px） */
  radius?: number;
  /** 可见卡片数 */
  visibleCards?: number;
  /** 卡片宽（px） */
  cardWidth?: number;
  /** 卡片高（px） */
  cardHeight?: number;
  /** 动画每帧旋转角度 */
  rotateStep?: number;
  /** 自动播放间隔（ms） */
  interval?: number;
  autoplay?: boolean;
  loop?: boolean;
  className?: string;

  // legacy props kept for API compat — ignored in circular mode
  depth?: number;
  spread?: number;
  tilt?: number;
  tiltDirection?: "left" | "right";
  perspective?: number;
  falloff?: number;
  blur?: number;
}

/**
 * DepthCarousel — 3D 圆环画廊。
 * 照片沿圆弧排列，中心卡片正面朝前，两侧卡片沿 Y 轴向后旋转。
 */
export function DepthCarousel({
  items,
  radius = 520,
  visibleCards = 5,
  cardWidth = 280,
  cardHeight = 380,
  interval = 3500,
  autoplay = false,
  loop = true,
  className,
}: DepthCarouselProps) {
  const [active, setActive] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [lightbox, setLightbox] = useState<number | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const dragRef = useRef<{
    startX: number;
    startActive: number;
    moved: boolean;
  } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerW, setContainerW] = useState(0);
  const len = items.length;

  // —— 指针视差：整环随光标阻尼微倾（rAF 追踪，出界回正，拖拽时不打扰）——
  const stageRef = useRef<HTMLDivElement>(null);
  const tiltTarget = useRef({ x: 0, y: 0 });
  const tiltNow = useRef({ x: 0, y: 0 });
  const rafRef = useRef<number | null>(null);

  const stepTilt = useCallback(() => {
    const now = tiltNow.current;
    const target = tiltTarget.current;
    now.x += (target.x - now.x) * 0.07;
    now.y += (target.y - now.y) * 0.07;
    const el = stageRef.current;
    if (el) {
      el.style.setProperty("--tilt-x", `${now.x.toFixed(3)}deg`);
      el.style.setProperty("--tilt-y", `${now.y.toFixed(3)}deg`);
    }
    if (
      Math.abs(target.x - now.x) < 0.01 &&
      Math.abs(target.y - now.y) < 0.01
    ) {
      rafRef.current = null;
      return;
    }
    rafRef.current = requestAnimationFrame(stepTilt);
  }, []);

  const kickTilt = useCallback(() => {
    if (rafRef.current === null && !reducedMotion) {
      rafRef.current = requestAnimationFrame(stepTilt);
    }
  }, [reducedMotion, stepTilt]);

  useEffect(
    () => () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      if (tiltMeasureRaf.current !== null) cancelAnimationFrame(tiltMeasureRaf.current);
    },
    []
  );

  // 指针坐标先记账，同一帧只做一次 getBoundingClientRect（mousemove 高频触发）
  const pendingTiltRef = useRef<{ x: number; y: number } | null>(null);
  const tiltMeasureRaf = useRef<number | null>(null);

  const onMouseTilt = (e: React.MouseEvent) => {
    if (reducedMotion || dragRef.current || !containerRef.current) return;
    pendingTiltRef.current = { x: e.clientX, y: e.clientY };
    if (tiltMeasureRaf.current !== null) return;
    tiltMeasureRaf.current = requestAnimationFrame(() => {
      tiltMeasureRaf.current = null;
      const pending = pendingTiltRef.current;
      const el = containerRef.current;
      if (!pending || !el) return;
      const r = el.getBoundingClientRect();
      const nx = ((pending.x - r.left) / r.width) * 2 - 1;
      const ny = ((pending.y - r.top) / r.height) * 2 - 1;
      tiltTarget.current = { x: -ny * 2.5, y: nx * 6 };
      kickTilt();
    });
  };

  // 容器感知：宽度变化时重算圆环几何（高度变化不回写宽度，不会成环）
  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => setContainerW(el.clientWidth));
    ro.observe(el);
    setContainerW(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  const fit = computeFitGeometry(containerW, len, cardWidth, radius, visibleCards);
  // 中央卡被 translateZ 拉近后的放大率，决定 stage 实际占高
  const centerMagnify = PERSPECTIVE / (PERSPECTIVE - fit.radius);
  const stageHeight = Math.round(cardHeight * centerMagnify) + 48;

  const goTo = useCallback(
    (idx: number) => {
      if (loop) {
        setActive(((idx % len) + len) % len);
      } else {
        setActive(Math.max(0, Math.min(idx, len - 1)));
      }
    },
    [len, loop]
  );

  const next = useCallback(() => goTo(active + 1), [goTo, active]);
  const prev = useCallback(() => goTo(active - 1), [goTo, active]);

  // —— 灯箱：点开照片进入暗房。originRect 是 FLIP 起点（被点卡片的屏幕矩形）——
  const originRectRef = useRef<DOMRect | null>(null);
  const suppressClickRef = useRef(false);
  const ptFiredRef = useRef(false);

  const openLightbox = useCallback(
    (i: number) => {
      const el = containerRef.current?.querySelector<HTMLElement>(
        `[data-lb-card="${i}"]`
      );
      originRectRef.current = el?.getBoundingClientRect() ?? null;
      pauseAutoplay();
      tiltTarget.current = { x: 0, y: 0 };
      kickTilt();
      goTo(i); // 环在墨色后面转到该卡，关闭时才能原位收回
      setLightbox(i);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- pauseAutoplay 闭包读 timerRef，稳定
    [goTo, kickTilt]
  );

  /** 关闭收回时读取目标卡片当前位置；卡片在环上不可见则退化为淡出 */
  const resolveOrigin = useCallback((idx: number) => {
    const el = containerRef.current?.querySelector<HTMLElement>(
      `[data-lb-card="${idx}"]`
    );
    if (!el || parseFloat(el.style.opacity || "1") < 0.3) return null;
    return el.getBoundingClientRect();
  }, []);

  // 验证钩子：?pt-lightbox=N 直接打开第 N 张（headless 截图 / 深链用）。
  // 置位放在回调里：StrictMode 的 卸载→重挂 会清掉第一个定时器，重挂后要能重新排上
  useEffect(() => {
    const raw = new URLSearchParams(window.location.search).get("pt-lightbox");
    if (raw === null) return;
    const n = Math.min(Math.max(parseInt(raw, 10) || 1, 1), Math.max(len, 1));
    const t = setTimeout(() => {
      if (ptFiredRef.current) return;
      ptFiredRef.current = true;
      openLightbox(n - 1);
    }, 120);
    return () => clearTimeout(t);
  }, [openLightbox, len]);

  // detect prefers-reduced-motion
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  // autoplay：标签页隐藏 / 轮播滚出视口都停表（滚出视口仍每 3.5s 翻页是纯浪费）
  const inViewRef = useRef(true);
  useEffect(() => {
    if (!autoplay || reducedMotion || len <= 1) return;
    const start = () => {
      if (timerRef.current == null && inViewRef.current) {
        timerRef.current = setInterval(next, interval);
      }
    };
    const stop = () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
    start();
    const onVisibility = () => {
      if (document.hidden) stop();
      else start();
    };
    const io = new IntersectionObserver(([entry]) => {
      inViewRef.current = entry.isIntersecting;
      if (entry.isIntersecting) start();
      else stop();
    });
    if (containerRef.current) io.observe(containerRef.current);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stop();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [autoplay, interval, next, reducedMotion, len]);

  const pauseAutoplay = () => {
    if (timerRef.current) clearInterval(timerRef.current);
  };
  const resumeAutoplay = () => {
    if (autoplay && !reducedMotion && len > 1) {
      if (timerRef.current) clearInterval(timerRef.current);
      timerRef.current = setInterval(next, interval);
    }
  };

  // wheel navigation (throttled)
  const wheelTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onWheel = useCallback(
    (e: React.WheelEvent) => {
      if (wheelTimer.current) return;
      if (Math.abs(e.deltaY) < 10) return;
      if (e.deltaY > 0) next();
      else prev();
      wheelTimer.current = setTimeout(() => {
        wheelTimer.current = null;
      }, 400);
    },
    [next, prev]
  );

  // drag/swipe navigation
  const onPointerDown = (e: React.PointerEvent) => {
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    dragRef.current = { startX: e.clientX, startActive: active, moved: false };
    pauseAutoplay();
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    // 拖拽过阈值后，吞掉随后落在卡片按钮上的 click，避免转动误开灯箱
    if (Math.abs(dx) > 6) dragRef.current.moved = true;
    const threshold = 80;
    const steps = Math.round(dx / threshold);
    goTo(dragRef.current.startActive - steps);
  };
  const onPointerUp = () => {
    if (dragRef.current?.moved) suppressClickRef.current = true;
    dragRef.current = null;
    resumeAutoplay();
  };

  // keyboard
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowLeft") prev();
    else if (e.key === "ArrowRight") next();
  };

  if (len === 0) return null;

  // angle between adjacent cards — 夹角上限 ~32°：卡多时不再均分整圆，
  // 侧卡才不会透视成细条（画廊观感优先于几何闭合）
  const arc = fit.arc;

  return (
    <div
      ref={containerRef}
      className={cn("relative w-full select-none outline-none", className)}
      style={{ perspective: `${PERSPECTIVE}px` }}
      onMouseEnter={pauseAutoplay}
      onMouseMove={onMouseTilt}
      onMouseLeave={() => {
        resumeAutoplay();
        tiltTarget.current = { x: 0, y: 0 };
        kickTilt();
      }}
      onWheel={onWheel}
      onClickCapture={(e) => {
        if (!suppressClickRef.current) return;
        e.preventDefault();
        e.stopPropagation();
        suppressClickRef.current = false;
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onKeyDown={onKeyDown}
      tabIndex={0}
      role="region"
      aria-roledescription="轮播"
      aria-label="照片轮播"
    >
      {/* 3D stage */}
      <div
        ref={stageRef}
        className="relative mx-auto flex items-center justify-center"
        style={{
          height: `${stageHeight}px`,
          transformStyle: "preserve-3d",
          transform: "rotateX(var(--tilt-x, 0deg)) rotateY(var(--tilt-y, 0deg))",
        }}
      >
        {/* 地面投影：让环廊「浮于案上」有落点 */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-1 left-1/2 h-12 w-[min(520px,70%)] -translate-x-1/2 rounded-[50%] bg-black/15 blur-2xl"
        />
        {items.map((item, i) => {
          // signed distance from active index
          let diff = i - active;
          if (loop) {
            if (diff > len / 2) diff -= len;
            if (diff < -len / 2) diff += len;
          }

          const angle = diff * arc;
          const absDiff = Math.abs(diff);
          const maxVisible = Math.floor(fit.visibleCards / 2);
          const hidden = absDiff > maxVisible;

          // 景深衰减：离焦·降饱和·渐暗·收缩，侧片退成虚影——
          // 换片时各片穿越焦平面，即「拉焦点」的镜头感。
          // 退避只靠压暗与失焦：透明度下限抬高（0.34），壁纸（尤其线稿类）
          // 一概不许透过照片，底片保持致密
          const t = Math.min(absDiff / (maxVisible + 1), 1);
          const opacity = hidden ? 0 : Math.max(1 - t * 0.62, 0.34);
          const scale = hidden ? 0.7 : 1 - t * 0.2;
          const zIndex = visibleCards * 10 - absDiff;
          const blur = hidden ? 6 : t * 6;
          const brightness = 1 - t * 0.5;
          const saturate = 1 - t * 0.4;

          return (
            <div
              key={i}
              data-lb-card={i}
              className="absolute transition-all duration-[820ms] ease-[var(--ease-out)]"
              style={{
                width: `${cardWidth}px`,
                height: `${cardHeight}px`,
                transform: `rotateY(${angle}deg) translateZ(${fit.radius}px) scale(${scale})`,
                opacity: hidden ? 0 : opacity,
                zIndex,
                filter: `blur(${blur.toFixed(2)}px) brightness(${brightness.toFixed(3)}) saturate(${saturate.toFixed(3)})`,
                transformStyle: "preserve-3d",
                backfaceVisibility: "hidden",
              }}
            >
              <button
                type="button"
                aria-label={`放大查看：${item.alt}`}
                aria-haspopup="dialog"
                onClick={() => openLightbox(i)}
                className="group relative block h-full w-full cursor-zoom-in overflow-hidden rounded-2xl border border-border/60 bg-card text-left shadow-[0_18px_44px_-20px_rgba(27,26,23,0.42)] transition-colors duration-500 hover:border-border dark:border-white/10"
              >
                <Image
                  src={item.image}
                  alt={item.alt}
                  fill
                  sizes={`${cardWidth}px`}
                  className={cn(
                    "object-cover transition-transform duration-700 group-hover:scale-105",
                    i === active && !reducedMotion && "photo-breathe"
                  )}
                />
              </button>
            </div>
          );
        })}
      </div>

      {/* caption — key 重挂载，随换片升入 */}
      <p
        key={active}
        className="caption-rise mt-2 h-5 text-center font-mono text-xs text-muted-foreground"
        aria-live="polite"
      >
        <span className="tabular text-foreground/70">
          {String(active + 1).padStart(2, "0")}
        </span>
        <span className="mx-1.5 text-muted-foreground/50" aria-hidden="true">
          /
        </span>
        <span className="tabular">{String(len).padStart(2, "0")}</span>
        {items[active]?.alt && (
          <span className="ml-4 tracking-[0.08em]">{items[active].alt}</span>
        )}
      </p>

      {/* navigation arrows — 极简 chevron，无底座 */}
      <button
        type="button"
        onClick={prev}
        aria-label="上一张"
        className="press absolute left-1 top-1/2 z-50 -translate-y-1/2 p-2 text-muted-foreground/50 transition-all duration-300 hover:-translate-x-0.5 hover:text-foreground sm:left-2"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M15 18l-6-6 6-6" />
        </svg>
      </button>
      <button
        type="button"
        onClick={next}
        aria-label="下一张"
        className="press absolute right-1 top-1/2 z-50 -translate-y-1/2 p-2 text-muted-foreground/50 transition-all duration-300 hover:translate-x-0.5 hover:text-foreground sm:right-2"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 18l6-6-6-6" />
        </svg>
      </button>

      {/* pagination ticks — 刻度线替圆点 */}
      <div className="mt-4 flex items-center justify-center gap-1">
        {items.map((_, i) => (
          <button
            key={i}
            type="button"
            aria-label={`跳转到第 ${i + 1} 张`}
            onClick={() => goTo(i)}
            className="press flex h-5 items-center px-0.5"
          >
            <span
              className={cn(
                "block rounded-full transition-all duration-500 ease-[var(--ease-out)]",
                i === active
                  ? "h-[3px] w-7 bg-foreground/80"
                  : "h-[2px] w-2.5 bg-muted-foreground/30 hover:bg-muted-foreground/60"
              )}
            />
          </button>
        ))}
      </div>

      {/* 暗房灯箱 — 点开照片，墨色显影，FLIP 抽片放大 */}
      {lightbox !== null && (
        <PhotoLightbox
          photos={items.map((it) => ({ src: it.image, alt: it.alt }))}
          startIndex={lightbox}
          originRect={originRectRef.current}
          resolveOrigin={resolveOrigin}
          onNavigate={goTo}
          onClose={() => {
            setLightbox(null);
            resumeAutoplay();
          }}
        />
      )}
    </div>
  );
}

export default DepthCarousel;
