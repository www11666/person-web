"use client";

import { useEffect, useState } from "react";
import { formatDateShort } from "@/lib/utils";

/** 会话起点（模块级，仅客户端有值；SSR 走占位，水合后即真实秒数）。 */
const SESSION_START =
  typeof window === "undefined" ? 0 : window.performance.timeOrigin;

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function fmtClock(d: Date): string {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function fmtUptime(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  return `${pad(h)}:${pad(m)}:${pad(s)}`;
}

/**
 * 实时站点状态栏：在线脉冲 · 会话时长 · 当前时刻 · 最近更新 · 时区。
 * 纯前端脉搏（时钟/秒数是真数据），reduced-motion 下脉冲静止而时刻照走。
 */
export function StatusBar({ latestPublishedAt }: { latestPublishedAt: string | null }) {
  const [now, setNow] = useState<Date | null>(null);
  const [ipTz, setIpTz] = useState<string | null>(null);

  useEffect(() => {
    setNow(new Date());
    // 标签页隐藏时停表：后台轮询每秒 setState 是纯浪费
    let id: number | null = null;
    const start = () => {
      if (id == null) id = window.setInterval(() => setNow(new Date()), 1000);
    };
    const stop = () => {
      if (id != null) {
        window.clearInterval(id);
        id = null;
      }
    };
    const onVisibility = () => {
      if (document.hidden) stop();
      else {
        setNow(new Date());
        start();
      }
    };
    if (!document.hidden) start();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  // 右侧时区优先取访客 IP 定位结果;查不到(内网/失败)则保持浏览器时区
  useEffect(() => {
    let cancelled = false;
    fetch("/api/geo")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { timezone?: string | null } | null) => {
        if (!cancelled && data?.timezone) setIpTz(data.timezone);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const date = now ?? null;
  const uptimeSec = now ? Math.max(0, (now.getTime() - SESSION_START) / 1000) : -1;
  const tz = ipTz ?? (now ? Intl.DateTimeFormat().resolvedOptions().timeZone : "");

  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-1 px-4 pb-2 pt-0.5 font-mono text-[11px] tabular-nums text-muted-foreground sm:px-6">
      <span className="inline-flex items-center gap-1.5">
        <span
          className="inline-block h-1.5 w-1.5 rounded-full"
          style={{
            backgroundColor: "hsl(var(--primary))",
            animation: date ? "pulse-dot 2.2s ease-in-out infinite" : "none",
          }}
          aria-hidden="true"
        />
        {date ? "在线" : "——"}
      </span>
      <span>{date ? `会话 ${fmtUptime(uptimeSec)}` : "会话 ——"}</span>
      <span>{date ? fmtClock(date) : "——:——:——"}</span>
      <span>{latestPublishedAt ? `更新 ${formatDateShort(latestPublishedAt)}` : ""}</span>
      <span className="ml-auto hidden sm:inline">{tz}</span>
    </div>
  );
}
