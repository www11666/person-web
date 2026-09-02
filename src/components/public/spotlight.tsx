"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

/**
 * Spotlight — 聚光提供者：指针 / 键盘焦点位置直写 --spot-* CSS 变量。
 * 变量沿子树继承，任何携带 .spot-row 的表面（::before 光斑）都会跟随点亮。
 * 位置不经 state、不触发渲染；卡内换焦不闪（relatedTarget 判定）。
 * getBoundingClientRect 按 rAF 合帧：列表逐行实例化，鼠标扫过时
 * 每个 pointermove 都读布局会形成强制重排风暴。
 */
export function Spotlight({
  as: Comp = "div",
  className,
  children,
  onPointerMove,
  onPointerLeave,
  onFocusCapture,
  onBlurCapture,
  ...rest
}: {
  as?: "div" | "li";
  className?: string;
  children?: React.ReactNode;
} & React.HTMLAttributes<HTMLElement>) {
  const rafRef = useRef<number | null>(null);
  const pendingRef = useRef<{
    el: HTMLElement;
    clientX?: number;
    clientY?: number;
  } | null>(null);

  useEffect(() => {
    return () => {
      if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  /** 以元素为坐标系写入 --spot-x/--spot-y 并点亮；不传坐标即居中 */
  function lightSpot(el: HTMLElement, clientX?: number, clientY?: number) {
    const rect = el.getBoundingClientRect();
    el.style.setProperty(
      "--spot-x",
      clientX === undefined ? `${rect.width / 2}px` : `${clientX - rect.left}px`
    );
    el.style.setProperty(
      "--spot-y",
      clientY === undefined ? `${rect.height / 2}px` : `${clientY - rect.top}px`
    );
    el.style.setProperty("--spot-o", "1");
  }

  /** 同一帧内多次 pointermove 只做一次布局读取 */
  function scheduleLight(el: HTMLElement, clientX?: number, clientY?: number) {
    pendingRef.current = { el, clientX, clientY };
    if (rafRef.current != null) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      const pending = pendingRef.current;
      if (pending) lightSpot(pending.el, pending.clientX, pending.clientY);
    });
  }

  /** 焦点在卡内移动（如标题链 → 标签链）不熄灭光斑 */
  function withinCard(e: React.FocusEvent<HTMLElement>): boolean {
    return Boolean(e.relatedTarget && e.currentTarget.contains(e.relatedTarget as Node));
  }

  return (
    <Comp
      className={cn(className)}
      onPointerMove={(e: React.PointerEvent<HTMLElement>) => {
        scheduleLight(e.currentTarget, e.clientX, e.clientY);
        onPointerMove?.(e);
      }}
      onPointerLeave={(e: React.PointerEvent<HTMLElement>) => {
        e.currentTarget.style.setProperty("--spot-o", "0");
        onPointerLeave?.(e);
      }}
      onFocusCapture={(e: React.FocusEvent<HTMLElement>) => {
        if (!withinCard(e)) scheduleLight(e.currentTarget);
        onFocusCapture?.(e);
      }}
      onBlurCapture={(e: React.FocusEvent<HTMLElement>) => {
        if (!withinCard(e)) e.currentTarget.style.setProperty("--spot-o", "0");
        onBlurCapture?.(e);
      }}
      {...rest}
    >
      {children}
    </Comp>
  );
}
