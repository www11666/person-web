"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { InkWallpaper } from "@/components/brand/ink-wallpaper";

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
function StampCluster({ gifs }: { gifs: SiteWallpaper[] }) {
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
            alt=""
            style={{ animationDelay: `${i * 180}ms` }}
            className="site-bg-stamp site-bg-enter site-bg-motion pointer-events-none"
          />
        </div>
      ))}
    </div>
  );
}

/**
 * 轮换「场景」：全屏视频/网页壁纸各算一场；全部启用的 GIF 打包成一场「画片群」。
 * 场景互斥——同一时刻要么全屏层、要么页边画片群，定时随机轮换（不与当前重复）。
 */
type Scene = { kind: "motion"; index: number } | { kind: "gif-cluster" };

/**
 * 全站动态背景（Wallpaper Engine）：
 *  - 无启用壁纸 → 生成式墨纹（原行为）；
 *  - video → 全屏静音循环视频；标签页隐藏时暂停（对齐墨纹停帧行为）；
 *  - web  → sandbox iframe（无 allow-same-origin，第三方 JS 触不到主站会话）；
 *  - gif  → 「画片群」：小图放大必糊，故所有启用的 GIF 一起以原始比例
 *           散布页边——每张独立随机落位，缓慢浮动摇曳；顺序与落位均随机，
 *           每次轮到该场景重新洗牌、各自平滑挪位（.site-bg-stamp 浮动动画）。
 * 首场由服务端随机定（initialIndex），SSR 直出无闪烁；之后客户端接力轮换。
 * reduced-motion：动效层由 CSS（.site-bg-motion）隐藏，露出海报静帧
 * （.site-bg-still）或底下的墨纹；墨纹组件自身也只画一帧。
 * 纸感蒙层伴随壁纸常驻（静帧同样压着正文，可读性蒙层不能少）。
 */
export function SiteBackground({
  wallpapers,
  initialIndex,
}: {
  wallpapers: SiteWallpaper[];
  initialIndex: number;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);

  // reduced-motion：不挂载任何动态壁纸源（视频/iframe/GIF 画片），
  // 而不是只靠 CSS 藏起来——否则视频照常全量缓冲播放、GIF 照常解码动画
  const [reducedMotion, setReducedMotion] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  // 画片群素材（该场景下全部同屏）；全屏层素材各算一场
  const gifs = wallpapers.filter((w) => w.type === "gif");
  const scenes: Scene[] = [
    ...wallpapers
      .map((wallpaper, index) => ({ wallpaper, index }))
      .filter(({ wallpaper }) => wallpaper.type === "video" || wallpaper.type === "web")
      .map(({ index }) => ({ kind: "motion", index }) as Scene),
    ...(gifs.length > 0 ? [{ kind: "gif-cluster" } as Scene] : []),
  ];

  // 服务端随机 initialIndex 落在 gif 上 → 首场即画片群（SSR 与客户端同构推导）
  const [pos, setPos] = useState(() => {
    const scenePos = scenes.findIndex((scene) =>
      scene.kind === "motion" ? scene.index === initialIndex : wallpapers[initialIndex]?.type === "gif",
    );
    return scenePos >= 0 ? scenePos : 0;
  });
  const scene = scenes[pos] ?? null;
  const motion = scene?.kind === "motion" ? wallpapers[scene.index] : null;

  // 定时轮换：随机换一场并避开当前（仅一场时不空转）
  useEffect(() => {
    if (scenes.length < 2) return;
    const timer = setInterval(() => {
      setPos((cur) => {
        let next = cur;
        while (next === cur) {
          next = Math.floor(Math.random() * scenes.length);
        }
        return next;
      });
    }, ROTATE_MS);
    return () => clearInterval(timer);
  }, [scenes.length]);

  useEffect(() => {
    if (motion?.type !== "video") return;
    function onVisibility() {
      const video = videoRef.current;
      if (!video) return;
      if (document.hidden) {
        video.pause();
      } else {
        void video.play().catch(() => {});
      }
    }
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [motion?.type]);

  const hasWallpaper = scene !== null;
  const scrim = hasWallpaper ? <div aria-hidden="true" className="bg-scrim" /> : null;

  return (
    <>
      <InkWallpaper />
      {motion?.type === "video" && !reducedMotion && (
        <>
          <video
            key={motion.src}
            ref={videoRef}
            src={motion.src}
            poster={motion.poster ?? undefined}
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
            aria-hidden="true"
            className="site-bg site-bg-enter site-bg-motion pointer-events-none"
          />
          {motion.poster && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={motion.poster}
              alt=""
              aria-hidden="true"
              className="site-bg site-bg-still pointer-events-none"
            />
          )}
        </>
      )}
      {motion?.type === "web" && !reducedMotion && (
        <iframe
          key={motion.src}
          src={motion.src}
          title="动态壁纸"
          sandbox="allow-scripts"
          aria-hidden="true"
          className="site-bg site-bg-enter site-bg-motion pointer-events-none"
        />
      )}
      {scrim}
      {scene?.kind === "gif-cluster" && !reducedMotion && (
        // 小尺寸 GIF「画片群」：全部启用项一起上场（放大铺满必糊），
        // 每张独立随机落位散布页边，逐张淡入 + 浮动摇曳；
        // 顺序与落位每次出现都重新随机。
        <StampCluster gifs={gifs} />
      )}
    </>
  );
}
