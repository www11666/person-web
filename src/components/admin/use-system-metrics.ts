"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dayjs from "dayjs";
import type { SystemMetrics } from "@/lib/system-metrics";

/** 系统指标取数：手动刷新 + 10s 自动轮询开关（两架构页共用） */
export function useSystemMetrics() {
  const [metrics, setMetrics] = useState<SystemMetrics | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [auto, setAuto] = useState(true);
  const [busy, setBusy] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const autoRef = useRef(auto);
  autoRef.current = auto;

  const refresh = useCallback(async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/system", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || "采集失败");
      setMetrics(json.data as SystemMetrics);
      setError(null);
      setUpdatedAt(dayjs().format("HH:mm:ss"));
    } catch (e) {
      setError(e instanceof Error ? e.message : "采集失败");
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    if (!auto) return;
    const timer = setInterval(() => {
      if (autoRef.current) refresh();
    }, 10_000);
    return () => clearInterval(timer);
  }, [auto, refresh]);

  return { metrics, error, auto, busy, updatedAt, toggleAuto: () => setAuto((v) => !v), refresh };
}
