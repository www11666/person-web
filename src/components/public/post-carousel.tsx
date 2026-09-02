"use client";

/**
 * 最近文章 · 青布函套轮播：深靛布面书衣（站点群青母色的暗调，非突兀黑块）
 * 裹纸叠活页卡，底部边条一排圆点如展柜铭牌位。
 * 动效：布面织纹压底；悬停时绸面高光随指针游走、函套向指针微倾；
 * 换页时一道斜光掠过布面，页码如印章盖落，正文各行错峰浮现（globals 的
 * case-sheen-pass / case-rise / case-stamp，reduced-motion 全数退静）。
 * 交互：圆点 / ←→ 键 / 轻扫翻页；悬停或切走标签页即暂停自动轮播，循环不停。
 * 归档入口由区块标题的「全部归档」承担。验证走 dev 截图（dev 运行时不要跑 next build）。
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent, PointerEvent } from "react";
import Link from "next/link";
import { estimateReadingTime, cn } from "@/lib/utils";
import type { PostListItem } from "@/types";

/** 自动轮播间隔（ms） */
const AUTOPLAY_MS = 4000;
/** 轻扫超过该位移（px）即翻页 */
const SWIPE_PX = 70;

const padded = (n: number) => String(n).padStart(2, "0");

function formatDate(post: PostListItem) {
  const d = post.publishedAt ? new Date(post.publishedAt) : null;
  return d
    ? `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}`
    : "未发布";
}

/** 卡面：巨号衬线序号压角，■ 分类 → 宋体标题 → 摘录，mono 元信息沉底。
 *  换页级联：页码印章盖落，正文各行 fade-up 错峰浮现（仅激活页播放） */
function CardFace({
  post,
  numeral,
  isActive,
}: {
  post: PostListItem;
  numeral: number;
  isActive: boolean;
}) {
  return (
    <article className="relative flex h-full flex-col overflow-hidden rounded-3xl border border-border/40 bg-card px-7 pb-9 pt-24 shadow-[0_32px_70px_-44px_rgba(27,26,23,0.5)] sm:px-10 sm:pb-12 sm:pt-28">
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute right-6 top-3 select-none font-display text-8xl font-semibold leading-none text-primary/25 sm:right-9 sm:top-4 sm:text-[8.5rem]",
          isActive && "case-stamp"
        )}
      >
        {padded(numeral + 1)}
      </span>

      {post.category && (
        <p
          className={cn(
            "relative flex items-center gap-2 pr-28 font-mono text-xs tracking-[0.18em] text-primary",
            isActive && "case-rise"
          )}
          style={isActive ? { animationDelay: "120ms" } : undefined}
        >
          <span aria-hidden="true" className="h-2 w-2 bg-primary/80" />
          {post.category.name}
        </p>
      )}

      <h3
        className={cn(
          "relative mt-4 line-clamp-2 pr-20 font-display text-3xl font-semibold leading-snug tracking-tight sm:pr-36 sm:text-[2.5rem]",
          isActive && "case-rise"
        )}
        style={isActive ? { animationDelay: "200ms" } : undefined}
      >
        {post.title}
      </h3>

      {post.excerpt && (
        <p
          className={cn(
            "relative mt-4 line-clamp-3 max-w-md text-[15px] leading-relaxed text-muted-foreground",
            isActive && "case-rise"
          )}
          style={isActive ? { animationDelay: "280ms" } : undefined}
        >
          {post.excerpt}
        </p>
      )}

      <p
        className={cn(
          "relative mt-auto tabular font-mono text-xs tracking-[0.06em] text-muted-foreground/70",
          isActive && "case-rise"
        )}
        style={isActive ? { animationDelay: "360ms" } : undefined}
      >
        {formatDate(post)} · {post.readingTime ?? estimateReadingTime(post.content ?? "")} 分钟 ·{" "}
        {post.views} 阅
      </p>
    </article>
  );
}

export function PostCarousel({
  posts,
  postHrefPrefix,
  interval = AUTOPLAY_MS,
  autoplay = true,
}: {
  posts: PostListItem[];
  /** 文章详情目录前缀，如 /u/xxx/blog */
  postHrefPrefix: string;
  /** 自动轮播间隔（ms） */
  interval?: number;
  autoplay?: boolean;
}) {
  const [active, setActive] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const swipeRef = useRef<{ startX: number; width: number } | null>(null);
  const movedRef = useRef(false); // 本轮手势是否发生过位移（抑制轻扫后误触链接）
  const frameRef = useRef<HTMLDivElement>(null);
  const len = posts.length;

  const goTo = useCallback((idx: number) => setActive(((idx % len) + len) % len), [len]);
  const next = useCallback(() => setActive((a) => (a + 1) % len), [len]);
  const prev = useCallback(() => setActive((a) => (a - 1 + len) % len), [len]);

  // detect prefers-reduced-motion
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  // autoplay：悬停暂停交给 pause/resume，切走标签页由 visibilitychange 接管
  useEffect(() => {
    if (!autoplay || reducedMotion || len <= 1) return;
    const start = () => {
      timerRef.current = setInterval(next, interval);
    };
    start();
    const onVisibility = () => {
      if (document.hidden) {
        if (timerRef.current) clearInterval(timerRef.current);
        timerRef.current = null;
      } else {
        start();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [autoplay, interval, next, reducedMotion, len]);

  const pauseAutoplay = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
  };
  const resumeAutoplay = () => {
    if (autoplay && !reducedMotion && len > 1 && !timerRef.current) {
      timerRef.current = setInterval(next, interval);
    }
  };

  /* 轻扫：pointerdown 时往 window 挂监听，up 后自拆；位移超阈值翻页，
     发生过位移则在链接 onClick 里拦下（与旧卡牌堆同一套抑制） */
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    swipeRef.current = { startX: e.clientX, width: e.currentTarget.offsetWidth };
    movedRef.current = false;

    const onMove = (ev: globalThis.PointerEvent) => {
      if (swipeRef.current && Math.abs(ev.clientX - swipeRef.current.startX) > 5) {
        movedRef.current = true;
      }
    };
    const onUp = (ev: globalThis.PointerEvent) => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      const s = swipeRef.current;
      swipeRef.current = null;
      if (!s || s.width <= 0) return;
      const dx = ev.clientX - s.startX;
      if (Math.abs(dx) > SWIPE_PX) (dx < 0 ? next : prev)();
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  /* 函套微倾 + 绸面高光：指针位置直写 CSS 变量与 transform，不进 React 状态；
     过渡挂在 frame 的 transition-transform 上，追随带阻尼（触屏与减动效退静） */
  const onFramePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (reducedMotion || e.pointerType === "touch") return;
    const el = frameRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    el.style.setProperty("--mx", `${(px * 100).toFixed(2)}%`);
    el.style.setProperty("--my", `${(py * 100).toFixed(2)}%`);
    el.style.transform = `perspective(1300px) rotateX(${((0.5 - py) * 2).toFixed(2)}deg) rotateY(${((px - 0.5) * 2.6).toFixed(2)}deg)`;
  };
  const onFramePointerLeave = () => {
    const el = frameRef.current;
    if (el) el.style.transform = ""; // 移出即松手，靠过渡摆回原位
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      next();
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      prev();
    }
  };

  if (len === 0) return null;

  return (
    <div
      ref={frameRef}
      role="group"
      aria-roledescription="轮播"
      aria-label="最新文章，左右方向键翻阅"
      tabIndex={0}
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
      onPointerMove={onFramePointerMove}
      onPointerLeave={onFramePointerLeave}
      onMouseEnter={pauseAutoplay}
      onMouseLeave={resumeAutoplay}
      className={cn(
        "group cloth-weave relative mx-auto w-full max-w-[44rem] select-none overflow-hidden rounded-[2rem]",
        "border border-white/10 bg-[#232743] p-4 shadow-[0_44px_90px_-48px_rgba(24,28,64,0.55)] transition-transform duration-200 ease-out will-change-transform sm:p-6",
        "dark:border-white/[0.08] focus-visible:outline-2 focus-visible:outline-ring"
      )}
    >
      {/* 同格堆叠：所有卡占同一 grid 单元格，位移由相对 active 的带符号距离驱动 */}
      <div className="relative grid h-[24rem] sm:h-[28rem]">
        {/* 背后纸叠：右上平行错位的两页空纸，靠层间柔影分离（影子带靛墨调） */}
        <div
          aria-hidden="true"
          className="absolute inset-0 rounded-3xl border border-white/10 bg-card/60 shadow-[0_18px_44px_-30px_rgba(10,12,34,0.62)]"
          style={{ transform: "translate(14px, -14px)" }}
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 rounded-3xl border border-border/30 bg-card/90 shadow-[0_18px_44px_-30px_rgba(12,14,40,0.4)]"
          style={{ transform: "translate(7px, -7px)" }}
        />

        {posts.map((post, i) => {
          // 带符号环形距离：循环翻页时新卡总从行进方向滑入
          let diff = i - active;
          if (diff > len / 2) diff -= len;
          if (diff < -len / 2) diff += len;
          const isActive = diff === 0;

          const style: CSSProperties = {
            transform: `translateX(${diff * 56}px)`,
            opacity: isActive ? 1 : 0,
            zIndex: 30 - Math.abs(diff),
            pointerEvents: isActive ? "auto" : "none",
          };

          return (
            <div
              key={post.id}
              aria-hidden={!isActive}
              style={style}
              className="col-start-1 row-start-1 transition-[transform,opacity] duration-500 ease-out motion-reduce:transition-none"
            >
              <CardFace post={post} numeral={i} isActive={isActive} />
              {isActive && (
                <Link
                  href={`${postHrefPrefix}/${post.slug}`}
                  aria-label={post.title}
                  onClick={(e) => {
                    if (movedRef.current) e.preventDefault();
                  }}
                  className="absolute inset-0 rounded-3xl outline-none focus-visible:outline-2 focus-visible:outline-ring"
                />
              )}
            </div>
          );
        })}
      </div>

      {/* 底部边条：展柜铭牌位 —— 居中圆点，右侧小计数 */}
      <div className="relative flex h-11 items-center justify-center gap-3 sm:h-12 sm:gap-3.5">
        {posts.map((post, i) => (
          <button
            key={post.id}
            type="button"
            aria-label={`跳到第 ${i + 1} 篇`}
            aria-current={i === active}
            onClick={() => goTo(i)}
            className="flex h-4 w-4 cursor-pointer items-center justify-center"
          >
            <span
              aria-hidden="true"
              className={cn(
                "h-[7px] w-[7px] rounded-full transition-colors duration-300",
                i === active ? "bg-[#faf9f6]" : "bg-white/25 hover:bg-white/50"
              )}
            />
          </button>
        ))}
        <p
          aria-hidden="true"
          className="tabular absolute right-4 font-mono text-[11px] tracking-[0.18em] text-white/35 sm:right-6"
        >
          <span className="text-white/70">{padded(active + 1)}</span> / {padded(len)}
        </p>
      </div>

      {/* 绸面反光：悬停时随指针浮现（--mx/--my 由 onFramePointerMove 直写） */}
      <div aria-hidden="true" className="cloth-sheen" />

      {/* 翻页光带：换页时一道斜光掠过布面（按 active 重挂即重放） */}
      <div key={active} aria-hidden="true" className="case-sheen-pass" />

      {/* 卡纸线：框内一圈发丝衬线，装裱感（压在卡片之上） */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-2 z-50 rounded-3xl border border-white/[0.06]"
      />

      {/* 计数仅留给读屏 */}
      <p aria-live="polite" className="sr-only tabular font-mono text-xs">
        第 {active + 1} 篇，共 {len} 篇
      </p>
    </div>
  );
}
