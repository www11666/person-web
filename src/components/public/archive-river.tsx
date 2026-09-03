"use client";

import { useLayoutEffect, useState } from "react";

interface RiverPoint {
  x: number;
  y: number;
}

/** Catmull-Rom 转三次贝塞尔：把节点串成一条缓弯墨线（不做参数化，标准均匀张力） */
function buildRiverPath(pts: RiverPoint[]): string {
  if (pts.length < 2) return "";
  let d = `M ${pts[0]!.x.toFixed(1)} ${pts[0]!.y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i]!;
    const p1 = pts[i]!;
    const p2 = pts[i + 1]!;
    const p3 = pts[i + 2] ?? p2;
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

/**
 * RiverLine — 逝水笺的河线：量测容器里所有 [data-river-node] 节点，
 * 连成一条平滑淡墨长线。pathLength=1 + dashoffset 由 CSS 侧 .river-line
 * 挂 view() scroll timeline 驱动：滚动时河向下游晕开；不支持或减动效则整条静显。
 * 纯装饰层：量测完成前不渲染路径，无入无 CLS。
 */
export function RiverLine({
  containerRef,
}: {
  containerRef: { readonly current: HTMLElement | null };
}) {
  const [d, setD] = useState("");

  useLayoutEffect(() => {
    let raf = 0;
    let ro: ResizeObserver | null = null;

    /* 量测合并进 rAF，避免 ResizeObserver 连触发连算 */
    function schedule() {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(measure);
    }
    function measure() {
      const container = containerRef.current;
      /* 分支暂被 display:none 藏起（竖/横双布局并存）时量出的全是 0，不画 */
      if (!container || container.offsetWidth === 0) {
        setD("");
        return;
      }
      const crect = container.getBoundingClientRect();
      const nodes = container.querySelectorAll<HTMLElement>("[data-river-node]");
      const pts = Array.from(nodes, (el) => {
        const r = el.getBoundingClientRect();
        return { x: r.left + r.width / 2 - crect.left, y: r.top + r.height / 2 - crect.top };
      });
      setD(pts.length >= 2 ? buildRiverPath(pts) : "");
    }
    /* 生产水合时容器 ref 可能比本组件的布局 effect 晚一拍挂上，effect 只跑一次
       不能等它：逐帧重探，容器就位后再观察尺寸并首测（纯装饰，未就位则不画） */
    function seek(attempt: number) {
      const container = containerRef.current;
      if (container) {
        ro = new ResizeObserver(schedule);
        ro.observe(container);
        document.fonts?.ready.then(schedule).catch(() => {});
        schedule();
        return;
      }
      if (attempt < 600) raf = requestAnimationFrame(() => seek(attempt + 1));
    }
    seek(0);
    return () => {
      ro?.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [containerRef]);

  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
    >
      {d && (
        <path
          d={d}
          pathLength={1}
          fill="none"
          strokeWidth={1.5}
          strokeDasharray={1}
          strokeDashoffset={0}
          className="river-line"
        />
      )}
    </svg>
  );
}
