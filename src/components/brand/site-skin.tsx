"use client";

import type { ReactNode } from "react";
import { useSeed } from "@/components/brand/seed-context";
import { hueFromSeed } from "@/lib/seed";

/**
 * 站点皮肤作用域：把种子派生的母色 hue 写入 CSS 变量 --seed-hue，
 * 由 globals.css 的 .site-param-skin 规则按纸墨双态组装强调色族。
 * 无包裹（登录/后台）时走 :root 兜底默认肤色。
 */
export function SiteSkin({ children }: { children: ReactNode }) {
  const { seed } = useSeed();
  const hue = hueFromSeed(seed);

  return (
    <div className="site-param-skin" style={{ "--seed-hue": String(hue) } as React.CSSProperties}>
      {children}
    </div>
  );
}