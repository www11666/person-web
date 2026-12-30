"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

/**
 * HeroTilt — 指针跟随的 3D 倾斜（±2.4°），松手弹回。
 * 仅精确指针（鼠标）启用；触屏与 prefers-reduced-motion 保持静止。
 */
export function HeroTilt({ children, className }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);

  const touch = useRef<{ id: number; x: number; y: number } | null>(null);
  const orbitAnimation = useRef<Animation | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!window.matchMedia("(pointer: fine)").matches) return;

    const MAX = 2.4;
    let raf = 0;
    let targetX = 0;
    let targetY = 0;
    let curX = 0;
    let curY = 0;
    let active = false;

    const loop = () => {
      curX += (targetX - curX) * 0.09;
      curY += (targetY - curY) * 0.09;
      el.style.transform = `perspective(1200px) rotateX(${curY.toFixed(3)}deg) rotateY(${curX.toFixed(3)}deg)`;
      if (active || Math.abs(targetX - curX) > 0.02 || Math.abs(targetY - curY) > 0.02) {
        raf = requestAnimationFrame(loop);
      } else {
        el.style.transform = "";
        raf = 0;
      }
    };
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(loop);
    };

    const onMove = (e: PointerEvent) => {
      const rect = el.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width - 0.5;
      const ny = (e.clientY - rect.top) / rect.height - 0.5;
      targetX = nx * MAX * 2;
      targetY = -ny * MAX * 2;
      active = true;
      kick();
    };
    const onLeave = () => {
      targetX = 0;
      targetY = 0;
      active = false;
      kick();
    };

    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", onLeave);
    return () => {
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div ref={ref} className={cn("will-change-transform", className)}
      onPointerDown={event => {
        touch.current = event.pointerType === "touch" && event.isPrimary
          ? { id: event.pointerId, x: event.clientX, y: event.clientY } : null;
      }}
      onPointerCancel={() => { touch.current = null; }}
      onPointerUp={event => {
        const start = touch.current;
        touch.current = null;
        if (!start || start.id !== event.pointerId || Math.hypot(event.clientX - start.x, event.clientY - start.y) > 10) return;
        if ((event.target as Element).closest("a, button, input, label, textarea, select")) return;
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        const dot = event.currentTarget.querySelector("[data-tap-orbit]");
        orbitAnimation.current?.cancel();
        if (dot) orbitAnimation.current = dot.animate([
          { transform: "rotate(0deg)", opacity: 0 },
          { transform: "rotate(38deg)", opacity: 0.7, offset: 0.22 },
          { transform: "rotate(180deg)", opacity: 0 },
        ], { duration: 620, easing: "ease-out" });
      }}>
      {children}
    </div>
  );
}
