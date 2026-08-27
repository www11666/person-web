"use client";

import { useEffect, useRef } from "react";
import { useTheme } from "next-themes";
import { useSeed } from "@/components/brand/seed-context";
import { hueFromSeed, mulberry32, wallpaperParams } from "@/lib/seed";

/**
 * 种子派生淡墨纹壁纸：尾随内容的一层极淡「活印章经纬 + 墨点弥散」。
 * - 色相随种子微调（再生成即重绘）；暗色比亮色更淡；
 * - prefers-reduced-motion → 只画一帧静止；
 * - 标签页隐藏停帧、dpr 收敛到 2；aria-hidden，绝不干扰阅读。
 */
export function InkWallpaper() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { seed } = useSeed();
  const { resolvedTheme } = useTheme();

  useEffect(() => {
    const rawCanvas = canvasRef.current;
    if (!rawCanvas) return;
    const rawCtx = rawCanvas.getContext("2d");
    if (!rawCtx) return;
    const canvas = rawCanvas;
    const ctx = rawCtx;

    const hue = hueFromSeed(seed);
    const p = wallpaperParams(seed);
    const rand = mulberry32(seed ^ 0x51ab);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dark = resolvedTheme === "dark";
    const ink = dark ? 0.22 : 0.4;

    const dots = Array.from({ length: p.particles }, () => ({
      x: rand() * 100,
      y: rand() * 100,
      r: 0.5 + rand() * 2.2,
      ph: rand() * Math.PI * 2,
    }));
    const lines = Array.from({ length: p.weaveLines }, (_, i) => ({
      a: (i / p.weaveLines) * Math.PI + rand() * 0.6,
      cx: 20 + rand() * 60,
      cy: 20 + rand() * 60,
    }));

    let width = 0;
    let height = 0;
    let raf = 0;
    let elapsed = 0;
    let running = true;

    function draw(t: number) {
      ctx.clearRect(0, 0, width, height);
      for (const d of dots) {
        const dx = Math.sin(t * 0.0005 + d.ph) * 1.2;
        const dy = Math.cos(t * 0.00035 + d.ph) * 1.2;
        const x = ((d.x + dx + 100) % 100) * (width / 100);
        const y = ((d.y + dy + 100) % 100) * (height / 100);
        ctx.beginPath();
        ctx.arc(x, y, Math.max(0.5, d.r), 0, Math.PI * 2);
        ctx.fillStyle = `hsl(${hue} 66% 50% / ${0.03 * ink})`;
        ctx.fill();
      }
      for (const l of lines) {
        const cx = l.cx * (width / 100);
        const cy = l.cy * (height / 100);
        const reach = Math.max(width, height) * 0.9;
        ctx.beginPath();
        ctx.moveTo(cx - Math.cos(l.a) * reach, cy - Math.sin(l.a) * reach);
        ctx.lineTo(cx + Math.cos(l.a) * reach, cy + Math.sin(l.a) * reach);
        ctx.strokeStyle = `hsl(${hue} 50% 42% / ${0.015 * ink})`;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw(elapsed);
    }
    resize();

    if (reduce) {
      draw(0);
      // reduced-motion 下仍需监听 resize 重绘单帧
      const onResize = () => { resize(); };
      window.addEventListener("resize", onResize);
      return () => {
        window.removeEventListener("resize", onResize);
      };
    }

    let last = performance.now();
    function frame(now: number) {
      if (!running) return;
      elapsed += now - last;
      last = now;
      draw(elapsed);
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);

    function onVisibility() {
      if (document.hidden) {
        running = false;
        cancelAnimationFrame(raf);
      } else {
        running = true;
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    }
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("resize", resize);

    return () => {
      running = false;
      cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("resize", resize);
    };
  }, [seed, resolvedTheme]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="ink-wallpaper pointer-events-none fixed inset-0 z-0 h-full w-full"
    />
  );
}
