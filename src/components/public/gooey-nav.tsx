"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import type { NavItem } from "@/components/public/nav-items";

/* ------------------------------------------------------------------ */
/*  GooeyNav — 粘稠液态导航 + 粒子效果                                  */
/*  SVG feGaussianBlur + feColorMatrix 实现「粘稠合并」视觉             */
/* ------------------------------------------------------------------ */

interface Particle {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  hue: number;
}

interface GooeyNavProps {
  items: NavItem[];
  className?: string;
}

export function GooeyNav({ items, className }: GooeyNavProps) {
  const pathname = usePathname();
  const navRef = useRef<HTMLDivElement>(null);
  const linkRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<Particle[]>([]);
  const animFrameRef = useRef<number>(0);
  const idCounter = useRef(0);

  const [pill, setPill] = useState({ left: 0, width: 0 });
  const [ready, setReady] = useState(false);
  /** 点击后、导航落定前的目标 href：期间隐藏指示线 */
  const [pendingHref, setPendingHref] = useState<string | null>(null);

  /* ---- 活跃项检测：最长前缀匹配 ----
     header 传入的是含 basePath 的完整 href（「首页」= /u/:name，不是 "/"），
     所有子路由都 startsWith(basePath)，必须取最具体的命中并做边界检查。 */
  const isActive = useCallback(
    (href: string) => {
      if (href === "/") return pathname === "/";
      return pathname === href || pathname.startsWith(`${href}/`);
    },
    [pathname]
  );

  const activeIndex = (() => {
    let best = -1;
    let bestLen = -1;
    items.forEach((item, i) => {
      if (isActive(item.href) && item.href.length > bestLen) {
        best = i;
        bestLen = item.href.length;
      }
    });
    return best >= 0 ? best : 0;
  })();

  /* 导航落定（目标项成为活跃项）后让指示线重现 */
  useEffect(() => {
    if (pendingHref && isActive(pendingHref)) setPendingHref(null);
  }, [pathname, pendingHref, isActive]);

  /* 兜底：导航被中断时不让指示线永久消失 */
  useEffect(() => {
    if (!pendingHref) return;
    const t = window.setTimeout(() => setPendingHref(null), 3000);
    return () => window.clearTimeout(t);
  }, [pendingHref]);

  /* ---- 计算 pill 位置 ---- */
  const measurePill = useCallback(() => {
    const nav = navRef.current;
    const link = linkRefs.current[activeIndex];
    if (!nav || !link) return;
    const navRect = nav.getBoundingClientRect();
    const linkRect = link.getBoundingClientRect();
    setPill({
      left: linkRect.left - navRect.left,
      width: linkRect.width,
    });
    setReady(true);
  }, [activeIndex]);

  useEffect(() => {
    measurePill();
    window.addEventListener("resize", measurePill);
    return () => window.removeEventListener("resize", measurePill);
  }, [measurePill]);

  /* ---- 粒子发射 ---- */
  const emitParticles = useCallback(
    (x: number, y: number) => {
      const count = 15;
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.8;
        const speed = 1.5 + Math.random() * 3.5;
        particlesRef.current.push({
          id: idCounter.current++,
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 1,
          maxLife: 0.4 + Math.random() * 0.5,
          size: 2 + Math.random() * 4,
          hue: 210 + Math.random() * 40,
        });
      }
    },
    []
  );

  /* ---- 粒子动画循环 ---- */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      ctx.scale(dpr, dpr);
    };
    resize();
    window.addEventListener("resize", resize);

    let lastTime = performance.now();
    const loop = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const rect = canvas.getBoundingClientRect();
      ctx.clearRect(0, 0, rect.width, rect.height);

      const particles = particlesRef.current;
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life -= dt / p.maxLife;
        if (p.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 2.5 * dt; // gravity
        p.vx *= 0.98;

        const alpha = p.life * 0.75;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
        ctx.fillStyle = `hsla(${p.hue}, 70%, 60%, ${alpha})`;
        ctx.fill();
      }

      animFrameRef.current = requestAnimationFrame(loop);
    };
    animFrameRef.current = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(animFrameRef.current);
      window.removeEventListener("resize", resize);
    };
  }, []);

  /* ---- 点击处理 ---- */
  const handleClick = useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>, index: number) => {
      if (index === activeIndex) return;
      setPendingHref(items[index].href);
      const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
      const canvasRect = canvasRef.current?.getBoundingClientRect();
      if (canvasRect) {
        emitParticles(
          rect.left + rect.width / 2 - canvasRect.left,
          rect.top + rect.height / 2 - canvasRect.top
        );
      }
    },
    [activeIndex, emitParticles]
  );

  return (
    <nav
      ref={navRef}
      className={cn("relative flex items-center gap-0.5", className)}
      aria-label="站点导航"
    >
      {/* SVG 粘稠滤镜 */}
      <svg className="absolute -z-10 h-0 w-0" aria-hidden="true">
        <defs>
          <filter id="gooey-filter">
            <feGaussianBlur in="SourceGraphic" stdDeviation="2" result="blur" />
            <feColorMatrix
              in="blur"
              mode="matrix"
              values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 18 -7"
              result="goo"
            />
            <feComposite in="SourceGraphic" in2="goo" operator="atop" />
          </filter>
        </defs>
      </svg>

      {/* 粒子画布 */}
      <canvas
        ref={canvasRef}
        className="pointer-events-none absolute inset-0 z-50 h-full w-full"
        style={{ overflow: "visible" }}
      />

      {/* 活跃指示线 — 底部群青细线（自左生长语义），切换时粘稠拉伸 */}
      <div
        aria-hidden="true"
        className="absolute bottom-0 z-0 h-[2.5px] rounded-full transition-all duration-500"
        style={{
          left: pill.left,
          width: pill.width,
          background: "hsl(var(--primary))",
          opacity: ready && !pendingHref ? 1 : 0,
          filter: "url(#gooey-filter)",
          transitionTimingFunction: "cubic-bezier(0.34, 1.56, 0.64, 1)",
        }}
      />

      {/* 导航链接 */}
      {items.map((item, i) => {
        const active = i === activeIndex;
        return (
          <Link
            key={item.href}
            ref={(el) => { linkRefs.current[i] = el; }}
            href={item.href}
            onClick={(e) => handleClick(e, i)}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative z-10 px-3 py-1.5 text-sm",
              "transition-colors duration-300",
              "hover:text-foreground",
              active
                ? "font-medium text-foreground"
                : "text-muted-foreground"
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
