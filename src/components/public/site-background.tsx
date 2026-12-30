"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { InkWallpaper } from "@/components/brand/ink-wallpaper";
import { buildWallpaperScenes, getWallpaperPlayback, type WallpaperEnvironment } from "@/lib/wallpaper-state";
import { readWallpaperHidden, subscribeWallpaperHidden } from "@/lib/wallpaper-pref";

export type SiteWallpaper = {
  type: string;
  src: string;
  poster: string | null;
};

/** 轮换间隔：随机壁纸定时换一张 */
const ROTATE_MS = 30_000;

/**
 * 画片随机落位：全视口连续随机（百分比锚点，不做固定槽位），每张各自独立。
 * SSR 默认右侧居中（与客户端首帧一致），上屏前随机换位（useIsoLayoutEffect 不闪），
 * 此后随轮换定时各自平滑挪位。
 */
type StampSpot = { x: number; y: number };

function randomStampSpot(): StampSpot {
  // 留 12% 水平 / 18% 垂直边距，落点为画片中心；配合 24vw/34vh 尺寸上限不出屏
  return {
    x: 12 + Math.random() * 76,
    y: 18 + Math.random() * 64,
  };
}

function shuffle<T>(items: T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const useIsoLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

/** 落位默认值（SSR 首帧）：右侧居中，与客户端上屏前的随机换位衔接 */
const STAMP_SPOT_DEFAULT: StampSpot = { x: 88, y: 50 };

/**
 * 画片群：随画片场景挂载/卸载，故每次出现都重新洗牌 + 各自随机落位——
 * 洗牌/落位在 useState 初值（确定性）渲染后、上屏前（useIsoLayoutEffect）完成，
 * SSR 与客户端首帧一致无 hydration 告警，随机结果也不产生可见闪动。
 */
function StampCluster({ gifs, onError }: { gifs: SiteWallpaper[]; onError: (src: string) => void }) {
  const [items, setItems] = useState(gifs);
  const [spots, setSpots] = useState<StampSpot[]>(() =>
    gifs.map(() => STAMP_SPOT_DEFAULT),
  );
  useIsoLayoutEffect(() => {
    setItems(shuffle(gifs));
    setSpots(gifs.map(() => randomStampSpot()));
  }, []);
  // 轮换周期到点各自平滑挪到新落点（场景卸载即随之清理）
  useEffect(() => {
    const timer = setInterval(() => {
      setSpots((cur) => cur.map(() => randomStampSpot()));
    }, ROTATE_MS);
    return () => clearInterval(timer);
  }, []);
  return (
    // 全视口图层，排在蒙层之后（同层 DOM 靠后）保持鲜活，正文仍压在其上；
    // 每张画片由独立的槽位包裹，left/top 百分比锚定画片中心
    // （CSS translate(-50%,-50%)），挪位平滑过渡
    <div className="site-bg-stamp-group" aria-hidden="true">
      {items.map((gif, i) => (
        <div
          key={gif.src}
          className="site-bg-stamp-slot"
          style={{
            left: `${(spots[i] ?? STAMP_SPOT_DEFAULT).x}%`,
            top: `${(spots[i] ?? STAMP_SPOT_DEFAULT).y}%`,
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={gif.src}
            onError={() => onError(gif.src)}
            alt=""
            style={{ animationDelay: `${i * 180}ms` }}
            className="site-bg-stamp site-bg-enter site-bg-motion pointer-events-none"
          />
        </div>
      ))}
    </div>
  );
}

/** 单独读取环境后再挂载媒体，避免关闭/减少动态效果时预先下载视频。 */
export function SiteBackground({ wallpapers, initialIndex }: { wallpapers: SiteWallpaper[]; initialIndex: number }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [environment, setEnvironment] = useState<WallpaperEnvironment>({ ready: false, hidden: false, reducedMotion: false, visible: true });
  const [wide, setWide] = useState(false);
  const [failed, setFailed] = useState<Set<string>>(() => new Set());
  const [currentSrc, setCurrentSrc] = useState(wallpapers[initialIndex]?.src ?? "");

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const large = window.matchMedia("(min-width: 1680px)");
    const sync = () => {
      setEnvironment({ ready: true, hidden: readWallpaperHidden(), reducedMotion: reduced.matches, visible: !document.hidden });
      setWide(large.matches);
    };
    sync();
    const unsubscribe = subscribeWallpaperHidden(sync);
    reduced.addEventListener("change", sync);
    large.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      unsubscribe();
      reduced.removeEventListener("change", sync);
      large.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  const scenes = useMemo(() => buildWallpaperScenes(wallpapers, wide, failed), [wallpapers, wide, failed]);
  const scene = scenes.find(item => item.src === currentSrc || item.items?.some(gif => gif.src === currentSrc)) ?? scenes[0] ?? null;
  const playback = getWallpaperPlayback(environment);
  const showPoster = Boolean(playback.showPoster && scene?.poster);
  const showImage = environment.ready && !environment.hidden && scene?.kind === "image";
  const showVideo = Boolean(playback.mountVideo && scene?.kind === "video");
  const showAnimated = Boolean(playback.mountAnimated && scene && scene.kind !== "video" && scene.kind !== "image");
  const hasVisual = showImage || showPoster || showVideo || showAnimated;

  useEffect(() => {
    if (!playback.rotate || scenes.length < 2) return;
    const timer = setInterval(() => {
      const current = scenes.indexOf(scene!);
      // 从其余 N-1 场景均匀选一张，无 while 随机重试。
      const offset = 1 + Math.floor(Math.random() * (scenes.length - 1));
      setCurrentSrc(scenes[(current + offset) % scenes.length].src);
    }, ROTATE_MS);
    return () => clearInterval(timer);
  }, [playback.rotate, scenes, scene]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (playback.playVideo) void video.play().catch(() => {});
    else video.pause();
    return () => video.pause();
  }, [scene?.src, showVideo, playback.playVideo]);

  useEffect(() => {
    document.documentElement.classList.toggle("wp-active", hasVisual);
    return () => document.documentElement.classList.remove("wp-active");
  }, [hasVisual]);

  function failSource(src: string) {
    setFailed(previous => new Set(previous).add(src));
  }

  return (
    <>
      {!hasVisual && <InkWallpaper />}
      {showImage && scene && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={scene.src} alt="" aria-hidden="true" onError={() => failSource(scene.src)} className="site-bg pointer-events-none" />
      )}
      {showVideo && scene && (
        <video key={scene.src} ref={videoRef} src={scene.src} poster={scene.poster ?? undefined}
          autoPlay={playback.playVideo} muted loop playsInline preload="metadata" aria-hidden="true"
          onError={() => failSource(scene.src)} className="site-bg site-bg-enter site-bg-motion pointer-events-none" />
      )}
      {showPoster && scene?.poster && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={scene.poster} alt="" aria-hidden="true" onError={() => failSource(scene.src)} className="site-bg pointer-events-none" />
      )}
      {showAnimated && scene?.kind === "web" && (
        <iframe key={scene.src} src={scene.src} title="动态壁纸" sandbox="allow-scripts" tabIndex={-1}
          aria-hidden="true" onError={() => failSource(scene.src)} className="site-bg site-bg-enter site-bg-motion pointer-events-none" />
      )}
      {showAnimated && scene?.kind === "gif" && (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={scene.src} src={scene.src} alt="" aria-hidden="true" onError={() => failSource(scene.src)}
          className="site-bg-gif site-bg-enter site-bg-motion pointer-events-none" />
      )}
      {showAnimated && scene?.kind === "gif-cluster" && (
        <StampCluster key={scene.items?.map(item => item.src).join("|")} gifs={scene.items ?? []} onError={failSource} />
      )}
      {hasVisual && <div aria-hidden="true" className="bg-scrim" />}
    </>
  );
}
