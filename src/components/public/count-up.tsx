"use client";

import { useEffect, useState } from "react";

/**
 * CountUp — 数字进场滚动计数（0 → 终值，缓出）。
 * 仅对纯数字串生效（"11"、"1,190"、"2026.08"）；其余（"——"）原样静显。
 * SSR/无 JS 直出终值；prefers-reduced-motion 不做动画。
 * delay：开滚前静置毫秒数（用于与条目级联对齐）。
 */
export function CountUp({
  value,
  duration = 1300,
  delay = 0,
  className,
}: {
  value: string;
  duration?: number;
  delay?: number;
  className?: string;
}) {
  const parsed = /^[\d,]+(\.\d+)?$/.test(value)
    ? parseFloat(value.replace(/,/g, ""))
    : null;
  const decimals = value.includes(".") ? value.split(".")[1].length : 0;
  // 初值即终值：SSR 与无 JS 环境直接可见
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    if (parsed === null) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let raf = 0;
    const format = (v: number) =>
      v.toLocaleString("zh-CN", {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
        // 带小数的值（如年月 2026.08）不加千分位，避免变成 2,026.08
        useGrouping: decimals === 0,
      });
    setDisplay(format(0));
    const t0 = performance.now() + delay;
    const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
    const tick = (now: number) => {
      if (now < t0) {
        raf = requestAnimationFrame(tick);
        return;
      }
      const p = Math.min(1, (now - t0) / duration);
      setDisplay(format(parsed * easeOut(p)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [parsed, decimals, duration, delay, value]);

  return <span className={className}>{display}</span>;
}
