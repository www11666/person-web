"use client";

import { useEffect, useRef } from "react";
import { InkWallpaper } from "@/components/brand/ink-wallpaper";

export type SiteWallpaper = {
  type: string;
  src: string;
  poster: string | null;
};

/**
 * 全站动态背景（Wallpaper Engine）：
 *  - 无启用壁纸 → 生成式墨纹（原行为）；
 *  - video → 全屏静音循环视频；标签页隐藏时暂停（对齐墨纹停帧行为）；
 *  - web  → sandbox iframe（无 allow-same-origin，第三方 JS 触不到主站会话）。
 * reduced-motion：动效层由 CSS（.site-bg-motion）隐藏，露出海报静帧
 * （.site-bg-still）或底下的墨纹；墨纹组件自身也只画一帧。
 * 蒙层只伴随动效层出现（同为 .site-bg-motion），静帧/墨纹不需要。
 */
export function SiteBackground({ wallpaper }: { wallpaper: SiteWallpaper | null }) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (wallpaper?.type !== "video") return;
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
  }, [wallpaper?.type]);

  const active = wallpaper?.type === "video" || wallpaper?.type === "web";

  return (
    <>
      <InkWallpaper />
      {wallpaper?.type === "video" && (
        <>
          <video
            ref={videoRef}
            src={wallpaper.src}
            poster={wallpaper.poster ?? undefined}
            autoPlay
            muted
            loop
            playsInline
            preload="auto"
            aria-hidden="true"
            className="site-bg site-bg-motion pointer-events-none"
          />
          {wallpaper.poster && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={wallpaper.poster}
              alt=""
              aria-hidden="true"
              className="site-bg site-bg-still pointer-events-none"
            />
          )}
        </>
      )}
      {wallpaper?.type === "web" && (
        <iframe
          src={wallpaper.src}
          title="动态壁纸"
          sandbox="allow-scripts"
          aria-hidden="true"
          className="site-bg site-bg-motion pointer-events-none"
        />
      )}
      {active && <div aria-hidden="true" className="bg-scrim site-bg-motion" />}
    </>
  );
}
