"use client";

import { useEffect, useId, useState } from "react";
import { cn } from "@/lib/utils";

const STORAGE_KEY = "note_liked_ids";

/**
 * 赞 — 静止时只是一笔排版文本（underline-accent 全站 idiom）；
 * 点下的一瞬，一枚阴文朱印压在赞位：feTurbulence 位移出洇墨毛边，
 * 刻去的「赞」透出纸色，停一拍墨隐，落款只留朱红「已赞」。
 * 已赞过的（localStorage 恢复）直接呈朱标态，不补动画。单向，盖过即止。
 */
export function NoteLikeButton({ noteId, initialLikes }: { noteId: string; initialLikes: number }) {
  const [liked, setLiked] = useState(false);
  const [stamping, setStamping] = useState(false); // 盖章动效只在点击瞬间登场，谢幕后卸场
  const [bumped, setBumped] = useState(false); // 只在点击后让赞数翻起
  const [likes, setLikes] = useState(initialLikes);
  // 每实例独立的滤镜 id（同页多枚印，避免重复 id）；useId 冒号剥离保 url(#) 稳妥
  const filterId = `seal-ink${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;

  // 挂载后从 localStorage 恢复已点赞状态（避免 SSR 水合不一致）
  useEffect(() => {
    try {
      const ids = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]") as string[];
      if (ids.includes(noteId)) setLiked(true);
    } catch {
      /* ignore */
    }
  }, [noteId]);

  async function toggleLike() {
    if (liked) return;
    setLiked(true);
    setStamping(true);
    setBumped(true);
    setLikes((v) => v + 1);
    try {
      const response = await fetch(`/api/note/${noteId}/like`, { method: "POST" });
      const result = (await response.json()) as { success: boolean; data?: { likes: number } };
      if (result.success && result.data) setLikes(result.data.likes);
      try {
        const ids = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]") as string[];
        if (!ids.includes(noteId)) localStorage.setItem(STORAGE_KEY, JSON.stringify([...ids, noteId]));
      } catch {
        /* ignore */
      }
    } catch {
      /* 点赞失败时静默，保持本地状态 */
    }
  }

  return (
    <div className="relative inline-flex">
      <button
        type="button"
        onClick={toggleLike}
        aria-pressed={liked}
        aria-label={liked ? "已赞" : "赞这条说说"}
        className="press inline-flex items-baseline gap-2 rounded-sm outline-none focus-visible:outline-2 focus-visible:outline-ring"
      >
        {/* 落款朱标：方点（盖过印的记认） */}
        {liked && <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 self-center bg-destructive" />}
        <span
          className={cn(
            "underline-accent font-display text-[15px] font-medium leading-none",
            liked ? "text-destructive" : "text-foreground/70"
          )}
        >
          {liked ? "已赞" : "赞"}
        </span>
        <span
          key={likes}
          className={cn(
            "tabular font-mono text-[13px] leading-none transition-colors duration-300",
            liked ? "text-destructive/85" : "text-muted-foreground",
            bumped && "count-pop"
          )}
        >
          {likes}
        </span>
      </button>

      {/* 盖章即逝的阴文朱印（印泥借 destructive 朱红；毛边由噪声位移抖出） */}
      {stamping && (
        <span
          aria-hidden="true"
          onAnimationEnd={() => setStamping(false)}
          className="stamp-ephemeral pointer-events-none absolute -top-2.5 left-0 h-10 w-10 mix-blend-multiply dark:mix-blend-screen"
        >
          <svg viewBox="0 0 48 48" className="h-full w-full">
            <filter id={filterId} x="-15%" y="-15%" width="130%" height="130%">
              <feTurbulence type="fractalNoise" baseFrequency="0.72" numOctaves="2" seed="7" result="n" />
              <feDisplacementMap in="SourceGraphic" in2="n" scale="2.6" />
            </filter>
            <g filter={`url(#${filterId})`}>
              <rect x="5" y="5" width="38" height="38" rx="3" style={{ fill: "rgb(var(--destructive))" }} />
              <text
                x="24"
                y="24.6"
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="24"
                fontWeight="700"
                style={{ fontFamily: "var(--font-display)", fill: "rgb(var(--background))" }}
              >
                赞
              </text>
            </g>
          </svg>
        </span>
      )}
    </div>
  );
}
