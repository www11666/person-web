"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/** 单粒墨尘：当前位置/速度、字形落点、聚拢延迟、漂移相位与墨色深浅 */
type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  tx: number;
  ty: number;
  delay: number;
  phase: number;
  speed: number;
  size: number;
  alpha: number;
};

/* 墨尘手感参数（以站点数据字 30–36px 宋体为基准调校） */
const SAMPLE_STEP = 1; // 字形采样网格（px），越小越密
const DOT = 1.5; // 单粒墨点尺寸（px），网格加密后收小粒径保颗粒感
const SCATTER = 64; // 进场散布半径（px），约 1.8 倍数据字高，太大易飞出小画布被裁剪
const STAGGER = 450; // 左→右扫过总时长（ms）
const SPRING = 0.048; // 聚拢弹簧刚度
const FRICTION = 0.87; // 速度衰减（越大越「飘」）
const REPEL_RADIUS = 110; // 指针斥力作用半径（px）
const REPEL_FORCE = 2.6; // 斥力强度
const DRIFT = 0.7; // 静止漂移幅度（px）
const MAX_PARTICLES = 3000; // 单块画布粒子上限（超出随机抽稀保形）

/**
 * ParticleText — 墨尘数字：粒子自四周散点弹簧聚成文字，指针划过斥力拨墨，静止时微幅浮游。
 * ghost 文字层负责排版占位与 SSR/无 JS/reduced-motion 直出，激活后转透明由 canvas 接管；
 * 墨色取宿主计算色（直接吃 stat-c1~c4 种子色），监听 <html> class 深浅色切换即时换墨。
 */
export function ParticleText({ text, className }: { text: string; className?: string }) {
  const wrapRef = useRef<HTMLSpanElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [active, setActive] = useState(false);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let disposed = false;
    let raf = 0;
    let inView = false;
    let sampled = false;
    let width = 0;
    let height = 0;
    let color = "";
    let startedAt = 0;
    let pausedElapsed = 0;
    let prevWidth = 0;
    let particles: Particle[] = [];
    const pointer = { x: -1e4, y: -1e4 };

    const readColor = () => {
      color = getComputedStyle(wrap).color;
    };
    readColor();

    /* 深浅色切换（<html> class 翻转）即时换墨色 */
    const themeObserver = new MutationObserver(readColor);
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    /** 按宿主计算样式在离屏画布重绘文字并网格取样，生成/重定位粒子 */
    const sample = (keepPositions: boolean) => {
      const rect = wrap.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      if (width < 1 || height < 1) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      /* 与 ghost 同款字体；基线按 CSS 行盒公式（半行距 + ascent）对位 */
      const cs = getComputedStyle(wrap);
      const fontSize = parseFloat(cs.fontSize);
      /* 注意 fontSize 必须补回 px 单位，裸数字会让 canvas 静默拒收整个 font 串 */
      ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${fontSize}px ${cs.fontFamily}`;
      const metrics = ctx.measureText(text);
      const ascent = metrics.fontBoundingBoxAscent || fontSize * 0.86;
      const descent = metrics.fontBoundingBoxDescent || fontSize * 0.14;
      const lineHeight = parseFloat(cs.lineHeight) || fontSize;
      const baseline = (lineHeight - (ascent + descent)) / 2 + ascent;

      const off = document.createElement("canvas");
      off.width = Math.ceil(width);
      off.height = Math.ceil(height);
      const octx = off.getContext("2d", { willReadFrequently: true });
      if (!octx) return;
      octx.font = ctx.font;
      octx.fillText(text, 0, baseline);
      const { data } = octx.getImageData(0, 0, off.width, off.height);

      const points: Array<[number, number]> = [];
      for (let y = 0; y < off.height; y += SAMPLE_STEP) {
        for (let x = 0; x < off.width; x += SAMPLE_STEP) {
          if (data[(y * off.width + x) * 4 + 3] > 128) points.push([x, y]);
        }
      }
      /* 超上限随机抽稀（保形优于均匀降采样） */
      if (points.length > MAX_PARTICLES) {
        for (let i = points.length - 1; i > 0; i -= 1) {
          const j = Math.floor(Math.random() * (i + 1));
          [points[i], points[j]] = [points[j], points[i]];
        }
        points.length = MAX_PARTICLES;
      }

      const prev = particles;
      /* 宽度变了就不保旧位：字体切换/布局变化后旧落点会整体错位成重影 */
      const canKeep = keepPositions && prevWidth > 0 && Math.abs(prevWidth - width) < 0.5;
      particles = points.map(([tx, ty], i) => {
        const old = canKeep ? prev[i] : undefined;
        /* 散点：绕落点极坐标随机分布；delay 沿 x 左→右扫过 */
        const angle = Math.random() * Math.PI * 2;
        const dist = SCATTER * (0.35 + Math.random() * 0.65);
        return {
          x: old ? old.x : tx + Math.cos(angle) * dist,
          y: old ? old.y : ty + Math.sin(angle) * dist,
          /* 微弱初速：等待 stagger 的粒子也在缓缓爬行，避免整批静止发僵 */
          vx: old ? old.vx : (Math.random() - 0.5) * 0.6,
          vy: old ? old.vy : (Math.random() - 0.5) * 0.6,
          tx,
          ty,
          delay: old ? 0 : (tx / width) * STAGGER + Math.random() * 90,
          phase: Math.random() * Math.PI * 2,
          speed: 0.0007 + Math.random() * 0.0008,
          size: DOT * (0.75 + Math.random() * 0.55),
          alpha: 0.65 + Math.random() * 0.35,
        };
      });

      if (!sampled) {
        sampled = true;
        startedAt = performance.now();
        setActive(true);
      }
      prevWidth = width;
    };

    const tick = (now: number) => {
      raf = 0;
      const elapsed = now - startedAt;
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = color;
      const r2 = REPEL_RADIUS * REPEL_RADIUS;
      for (const p of particles) {
        /* 落点带相位差微幅游移，像纸上浮尘 */
        const tx = p.tx + Math.sin(elapsed * p.speed + p.phase) * DRIFT;
        const ty = p.ty + Math.cos(elapsed * p.speed * 0.85 + p.phase * 1.7) * DRIFT;
        /* 未到 stagger 时刻不受弹簧牵引，原地待命 */
        const pull = elapsed >= p.delay ? SPRING : 0;
        p.vx += (tx - p.x) * pull;
        p.vy += (ty - p.y) * pull;
        /* 指针斥力：半径内按距离衰减推开，松手由弹簧收回 */
        const dx = p.x - pointer.x;
        const dy = p.y - pointer.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < r2 && d2 > 0.01) {
          const d = Math.sqrt(d2);
          const f = (1 - d / REPEL_RADIUS) * REPEL_FORCE;
          p.vx += (dx / d) * f;
          p.vy += (dy / d) * f;
        }
        p.vx *= FRICTION;
        p.vy *= FRICTION;
        p.x += p.vx;
        p.y += p.vy;
        ctx.globalAlpha = p.alpha;
        ctx.fillRect(p.x, p.y, p.size, p.size);
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(tick);
    };

    /* 视口内才跑循环；暂停/恢复不重播聚拢（记忆已播进度） */
    const sync = () => {
      if (disposed || !sampled) return;
      if (inView && raf === 0) {
        startedAt = performance.now() - pausedElapsed;
        raf = requestAnimationFrame(tick);
      } else if (!inView && raf !== 0) {
        pausedElapsed = performance.now() - startedAt;
        cancelAnimationFrame(raf);
        raf = 0;
      }
    };

    const io = new IntersectionObserver(
      (entries) => {
        inView = entries[0]?.isIntersecting ?? false;
        sync();
      },
      { threshold: 0.1 },
    );
    io.observe(wrap);

    /* 尺寸变化：保留现位重定位，粒子平滑滑向新落点（不重播散开） */
    const ro = new ResizeObserver(() => {
      if (sampled) sample(true);
    });
    ro.observe(wrap);

    /* 等思源宋就绪再采样（避免回退字形）；load 兼作字体请求触发器 */
    const cs = getComputedStyle(wrap);
    document.fonts
      .load(`${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`, text)
      .catch(() => {})
      .then(() => {
        if (disposed) return;
        sample(false);
        sync();
      });

    const onMove = (e: PointerEvent) => {
      const rect = wrap.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
    };
    const onLeave = () => {
      pointer.x = -1e4;
      pointer.y = -1e4;
    };
    wrap.addEventListener("pointermove", onMove);
    wrap.addEventListener("pointerleave", onLeave);

    return () => {
      disposed = true;
      if (raf) cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      themeObserver.disconnect();
      wrap.removeEventListener("pointermove", onMove);
      wrap.removeEventListener("pointerleave", onLeave);
    };
  }, [text]);

  return (
    <span ref={wrapRef} className={cn("relative inline-block whitespace-nowrap", className)}>
      {/* ghost 文字层：定排版占位；激活后转透明让位粒子（内联样式确保盖过 stat-cN 的 color） */}
      <span aria-hidden="true" style={active ? { color: "transparent" } : undefined}>
        {text}
      </span>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full"
      />
      <span className="sr-only">{text}</span>
    </span>
  );
}
