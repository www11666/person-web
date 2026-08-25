"use client";

import { useMemo } from "react";
import { useSeed } from "@/components/brand/seed-context";
import { sealGeometry } from "@/lib/seed";
import { cn } from "@/lib/utils";

interface Line {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/**
 * 活印章：以博主姓名首字为底、由内容种子派生几何参数的生成式印章。
 * - 盖章入场（stamp-in）：载入 / 再生成时“啪”地压下；
 * - idle 呼吸（seal-breathe）：经纬线轻微脉动；
 * - hover：微放大 + 微旋转，薄膜互动；
 * - prefers-reduced-motion：由 globals.css 全局降为静态帧。
 */
export function LivingSeal({
  name,
  size = 44,
  className,
}: {
  name: string;
  size?: number;
  className?: string;
}) {
  const { seed } = useSeed();
  const g = useMemo(() => sealGeometry(seed), [seed]);

  const latticeLines = useMemo<Line[]>(() => {
    const lines: Line[] = [];
    const cx = 24;
    const cy = 24;
    for (let i = 0; i < g.lattice; i++) {
      const ang = (i / g.lattice) * Math.PI + (g.weaveRotate * Math.PI) / 180;
      const len = 14.5;
      lines.push({
        x1: cx - Math.cos(ang) * len,
        y1: cy - Math.sin(ang) * len,
        x2: cx + Math.cos(ang) * len,
        y2: cy + Math.sin(ang) * len,
      });
    }
    return lines;
  }, [g.lattice, g.weaveRotate]);

  return (
    <div
      key={seed}
      role="img"
      aria-label={`${name} 的印记`}
      className={cn(
        "inline-block shrink-0 cursor-pointer transition-transform duration-300 hover:rotate-1 hover:scale-105",
        className
      )}
      style={{
        width: size,
        height: size,
        animation: "stamp-in var(--dur-slow) var(--ease-out)",
      }}
    >
      <svg
        viewBox="0 0 48 48"
        width="100%"
        height="100%"
        className="block h-full w-full"
        fill="none"
        aria-hidden="true"
      >
        <g
          style={{
            transformOrigin: "24px 24px",
            animation: `seal-breathe ${g.breathe}s ease-in-out infinite`,
          }}
        >
          <g transform={`rotate(${g.tilt} 24 24)`}>
            {/* 外框（主强调色） */}
            <rect
              x="5"
              y="5"
              width="38"
              height="38"
              rx="5"
              stroke="hsl(var(--primary))"
              strokeWidth={g.border}
              vectorEffect="non-scaling-stroke"
            />
            {/* 回音内框（偏移一缕，印不齐的活气） */}
            <rect
              x="8.2"
              y="8.2"
              width="31.6"
              height="31.6"
              rx="3"
              stroke="hsl(var(--primary) / 0.35)"
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
            />
            {/* 经纬铺线 */}
            {latticeLines.map((l, i) => (
              <line
                key={i}
                x1={l.x1}
                y1={l.y1}
                x2={l.x2}
                y2={l.y2}
                stroke="hsl(var(--primary) / 0.42)"
                strokeWidth="0.9"
                vectorEffect="non-scaling-stroke"
              />
            ))}
            {/* 角落压印点 */}
            <circle cx="9.5" cy="38.5" r="1.1" fill="hsl(var(--primary))" />
          </g>
        </g>
        {/* 中央首字 */}
        <text
          x="24.2"
          y="24.2"
          dominantBaseline="central"
          textAnchor="middle"
          fontSize={g.charSize}
          fontWeight="700"
          fill="hsl(var(--primary))"
          style={{ fontFamily: "var(--font-ui)" }}
          transform={`rotate(${g.tilt} 24 24)`}
        >
          {name.charAt(0)}
        </text>
      </svg>
    </div>
  );
}