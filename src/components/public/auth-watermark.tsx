"use client";

import { useEffect, useRef } from "react";
import { LivingSeal } from "@/components/brand/living-seal";

/**
 * 认证扉页的巨印水印：以站点活印铺底成「图像主角」。
 * - 指针移动时极轻缓漂（CSS transition 负责平滑，JS 只写目标值）；
 * - ?pt-instant=1（定格终态验证）或 prefers-reduced-motion 时不挂视差，保持静态；
 * - 纯装饰层：aria-hidden + pointer-events none。
 */
export function AuthWatermark({ name }: { name: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const node = el;
    if (new URLSearchParams(window.location.search).has("pt-instant")) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let raf = 0;
    function onMove(e: PointerEvent) {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const wx = (e.clientX / window.innerWidth - 0.5) * 18;
        const wy = (e.clientY / window.innerHeight - 0.5) * 12;
        node.style.setProperty("--wx", `${wx.toFixed(2)}px`);
        node.style.setProperty("--wy", `${wy.toFixed(2)}px`);
      });
    }

    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div ref={ref} className="auth-watermark" aria-hidden="true">
      <LivingSeal name={name} size={64} className="auth-watermark-seal" />
    </div>
  );
}
