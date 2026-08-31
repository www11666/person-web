"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

/**
 * MaskedHeading — 文字作蒙版，以照片填充（background-clip: text）。
 * - fillSrc 为空时退化为种子色流光渐变（纯 CSS，无资产依赖）；
 * - 入场自左向右「擦亮」（纯 CSS 动画，SSR/无 JS 也可播）；
 * - 指针移动时填充微移（视差，仅精确指针；prefers-reduced-motion 关闭）。
 */
export function MaskedHeading({
  text,
  fillSrc,
  fillScale = 1.3,
  parallax = 14,
  className,
}: {
  text: string;
  fillSrc?: string | null;
  /** 填充图放大倍率（>1 留出视差余量） */
  fillScale?: number;
  /** 指针视差幅度（px） */
  parallax?: number;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || !fillSrc) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!window.matchMedia("(pointer: fine)").matches) return;

    const onMove = (e: PointerEvent) => {
      const rect = el.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > window.innerHeight) return;
      const nx = (e.clientX - rect.left) / rect.width - 0.5;
      const ny = (e.clientY - rect.top) / rect.height - 0.5;
      el.style.setProperty("--masked-mx", `${(-nx * parallax).toFixed(1)}px`);
      el.style.setProperty("--masked-my", `${(-ny * parallax).toFixed(1)}px`);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [fillSrc, parallax]);

  return (
    <span ref={ref} className={cn("masked-wipe inline-block", className)}>
      <span
        className={cn("masked-text", !fillSrc && "masked-gradient")}
        style={
          fillSrc
            ? {
                // 填充图走 CSS 变量，由 .masked-text 合成「墨罩 + 照片」双层，
                // 白底照片做填充时亮色下名字不至于发虚（暗色免罩）
                "--masked-fill": `url("${fillSrc}")`,
                backgroundSize: `${Math.round(fillScale * 100)}% auto`,
                backgroundPosition:
                  "calc(50% + var(--masked-mx, 0px)) calc(50% + var(--masked-my, 0px))",
              } as React.CSSProperties
            : undefined
        }
      >
        {text}
      </span>
    </span>
  );
}
