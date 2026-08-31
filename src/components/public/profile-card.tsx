"use client";

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import "./profile-card.css";

/** 内层渐变：群青藏蓝母色系（--seed-hue: 228），贴站点纸墨基调 */
const DEFAULT_INNER_GRADIENT =
  "linear-gradient(145deg, hsla(228, 30%, 22%, 0.85) 0%, hsla(228, 24%, 48%, 0.35) 100%)";

/** 缺省透光纹样：散点星芒（对应 ProfileCard 的 iconpattern.png） */
const DEFAULT_ICON_MASK = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' width='120' height='120'><g fill='#fff'><path d='M20 6l3.2 10.8L34 20l-10.8 3.2L20 34l-3.2-10.8L6 20l10.8-3.2z'/><path d='M86 40l2.4 8 8 2.4-8 2.4-2.4 8-2.4-8-8-2.4 8-2.4z'/><path d='M46 82l2.8 9.4 9.4 2.8-9.4 2.8-2.8 9.4-2.8-9.4-9.4-2.8 9.4-2.8z'/><circle cx='104' cy='14' r='2.4'/><circle cx='12' cy='100' r='2'/></g></svg>`
)}")`;

const clamp01 = (v: number) => Math.min(Math.max(v, 0), 1);
const adjust = (v: number, fMin: number, fMax: number, tMin: number, tMax: number) =>
  parseFloat((tMin + ((tMax - tMin) * (v - fMin)) / (fMax - fMin)).toFixed(3));

/**
 * 全息名片卡：ReactBits ProfileCard 的本地化移植。
 * 竖版卡片 = 背后辉光 + 内层渐变 + 星芒透光 + 指针高光 + 3D 倾斜，
 * 姓名走渐变字，人像以 luminosity 混合吃进背景。
 */
function ProfileCardComponent({
  name,
  title,
  avatarUrl,
  fallbackChar,
  iconUrl,
  innerGradient,
  behindGlowColor,
  behindGlowSize,
  className,
}: {
  name: string;
  /** 姓名下方的小字（专业/职位），空则不展示 */
  title?: string;
  avatarUrl?: string | null;
  /** 无头像时的兜底字符（通常取名字首字） */
  fallbackChar?: string;
  /** 透光纹理（luminance 蒙版），缺省用内置星芒 */
  iconUrl?: string;
  innerGradient?: string;
  behindGlowColor?: string;
  behindGlowSize?: string;
  className?: string;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef(0);
  const target = useRef({ x: 0.5, y: 0.5 });
  const current = useRef({ x: 0.5, y: 0.5 });
  const reduced = useRef(false);
  const [, setActive] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    reduced.current = mq.matches;
    const onChange = (e: MediaQueryListEvent) => {
      reduced.current = e.matches;
    };
    mq.addEventListener("change", onChange);
    return () => {
      mq.removeEventListener("change", onChange);
      if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const setVars = useCallback((px: number, py: number) => {
    const el = wrapRef.current;
    if (!el) return;
    const pctX = px * 100;
    const pctY = py * 100;
    el.style.setProperty("--pointer-x", `${pctX.toFixed(2)}%`);
    el.style.setProperty("--pointer-y", `${pctY.toFixed(2)}%`);
    el.style.setProperty("--background-x", `${adjust(px, 0, 1, 35, 65)}%`);
    el.style.setProperty("--background-y", `${adjust(py, 0, 1, 35, 65)}%`);
    el.style.setProperty("--pointer-from-left", px.toFixed(3));
    el.style.setProperty("--pointer-from-top", py.toFixed(3));
    el.style.setProperty("--rotate-x", `${(-(pctX - 50) / 5).toFixed(2)}deg`);
    el.style.setProperty("--rotate-y", `${((pctY - 50) / 4).toFixed(2)}deg`);
  }, []);

  const tick = useCallback(
    (ts: number) => {
      rafRef.current = null;
      const lastTs = lastTsRef.current;
      const dt = lastTs ? (ts - lastTs) / 1000 : 1 / 60;
      lastTsRef.current = ts;
      const k = 1 - Math.exp(-dt / 0.14);

      const c = current.current;
      const t = target.current;
      c.x += (t.x - c.x) * k;
      c.y += (t.y - c.y) * k;
      setVars(c.x, c.y);

      if (Math.abs(t.x - c.x) > 0.001 || Math.abs(t.y - c.y) > 0.001) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        lastTsRef.current = 0;
      }
    },
    [setVars]
  );

  const kick = useCallback(() => {
    if (rafRef.current == null) rafRef.current = requestAnimationFrame(tick);
  }, [tick]);

  const trackTo = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const el = wrapRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      target.current = {
        x: clamp01((e.clientX - rect.left) / (rect.width || 1)),
        y: clamp01((e.clientY - rect.top) / (rect.height || 1)),
      };
      kick();
    },
    [kick]
  );

  const handleEnter = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      setActive(true);
      if (reduced.current) return;
      // 从指针进入的位置直接起跳，避免光斑从中心扫过去的突兀感
      trackTo(e);
    },
    [trackTo]
  );

  const handleMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (reduced.current) return;
      trackTo(e);
    },
    [trackTo]
  );

  const handleLeave = useCallback(() => {
    setActive(false);
    target.current = { x: 0.5, y: 0.5 };
    if (!reduced.current) kick();
  }, [kick]);

  const style = useMemo(
    () =>
      ({
        "--pc-icon": iconUrl ? `url(${iconUrl})` : DEFAULT_ICON_MASK,
        "--pc-inner-gradient": innerGradient ?? DEFAULT_INNER_GRADIENT,
        "--pc-glow-color": behindGlowColor ?? "hsla(228, 45%, 62%, 0.5)",
        "--pc-glow-size": behindGlowSize ?? "50%",
      }) as React.CSSProperties,
    [iconUrl, innerGradient, behindGlowColor, behindGlowSize]
  );

  return (
    <div
      ref={wrapRef}
      className={className ? `pc-wrap ${className}` : "pc-wrap"}
      style={style}
      onPointerEnter={handleEnter}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
    >
      <div className="pc-behind" aria-hidden="true" />
      <div className="pc-shell">
        <div className="pc-card">
          <div className="pc-layer pc-inside" aria-hidden="true" />
          <div className="pc-layer pc-shine" aria-hidden="true" />
          {avatarUrl ? (
            <>
              <Image
                src={avatarUrl}
                alt={name}
                fill
                sizes="(max-width: 768px) 90vw, 460px"
                draggable={false}
                className="pc-photo"
              />
              <div className="pc-layer pc-tint" aria-hidden="true" />
            </>
          ) : (
            <span aria-hidden="true" className="pc-fallback font-display font-semibold">
              {fallbackChar}
            </span>
          )}
          <div className="pc-layer pc-scrim" aria-hidden="true" />
          <div className="pc-details">
            <div className="pc-name">{name}</div>
            {title && <div className="pc-title">{title}</div>}
          </div>
          <div className="pc-layer pc-glare" aria-hidden="true" />
          <div className="pc-layer pc-ring" aria-hidden="true" />
        </div>
      </div>
    </div>
  );
}

export const ProfileCard = memo(ProfileCardComponent);
