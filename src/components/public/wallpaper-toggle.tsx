"use client";

import { useEffect, useState } from "react";
import { ImageOff, Wallpaper } from "lucide-react";
import { Button } from "@/components/ui/button";
import { applyWallpaperHidden, readWallpaperHidden, subscribeWallpaperHidden } from "@/lib/wallpaper-pref";

/** 前台壁纸显示开关：关闭时壁纸层隐藏、回落墨纹背景（偏好存 localStorage） */
export function WallpaperToggle() {
  const [mounted, setMounted] = useState(false);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const sync = () => setHidden(readWallpaperHidden());
    sync();
    setMounted(true);
    return subscribeWallpaperHidden(sync);
  }, []);

  function toggle() {
    const next = !hidden;
    setHidden(next);
    applyWallpaperHidden(next);
  }

  // 防 dehydration 不匹配：挂载前渲染占位（对齐 ThemeToggle）
  if (!mounted) {
    return (
      <Button variant="ghost" size="icon" aria-label="壁纸开关" disabled>
        <Wallpaper className="h-5 w-5" />
      </Button>
    );
  }

  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={hidden ? "显示壁纸" : "隐藏壁纸"}
      aria-pressed={!hidden}
      onClick={toggle}
    >
      {hidden ? <ImageOff className="h-5 w-5" /> : <Wallpaper className="h-5 w-5" />}
    </Button>
  );
}
