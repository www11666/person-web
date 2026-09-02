"use client";

import { RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatBytes, formatDuration, type SystemMetrics } from "@/lib/system-metrics";

/**
 * 系统资源指标条（纯展示，取数由 SystemBoard 的 useSystemMetrics 驱动）：
 * 五格 KPI（运行时长 / CPU / 内存 / 存储 / 数据库）+ 自动刷新控制。
 * stat tile 规范：mono 无冒号标签、semibold 主值走文本色；计量条轨道同 ramp 浅步，
 * 占用越高填充由群青转琥珀/赤（≥70/≥85），状态一律方章文字标注不只靠颜色。
 */
export function SystemMetricsBar({
  metrics,
  error,
  auto,
  busy,
  updatedAt,
  onToggleAuto,
  onRefresh,
}: {
  metrics: SystemMetrics | null;
  error: string | null;
  auto: boolean;
  busy: boolean;
  updatedAt: string | null;
  onToggleAuto: () => void;
  onRefresh: () => void;
}) {
  const db = metrics?.db;
  const overallOk = !!metrics && !error && db?.online !== false;

  return (
    <section className="hud-panel relative" aria-label="系统资源指标">
      {/* —— 控制排：标题 + 状态章 + 刷新控制 —— */}
      <div className="flex flex-wrap items-center gap-3 border-b border-border px-5 py-3">
        <span className="font-mono text-[10px] tracking-[0.25em] text-primary/70">SYS</span>
        <h2 className="font-display text-base font-semibold">系统资源</h2>
        <span
          className={cn(
            "flag",
            overallOk ? "flag-ok" : error || db?.online === false ? "flag-danger" : "flag-muted"
          )}
          role="status"
        >
          <span className="flag-dot" aria-hidden="true" />
          {error ? "采集失败" : db?.online === false ? "数据库离线" : metrics ? "运行正常" : "采集中"}
        </span>
        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleAuto}
            aria-pressed={auto}
            className={cn(
              "flag transition-colors",
              auto ? "flag-accent" : "flag-muted hover:text-foreground"
            )}
          >
            <span className="flag-dot" aria-hidden="true" />
            自动刷新
          </button>
          <button
            type="button"
            onClick={onRefresh}
            disabled={busy}
            aria-label="手动刷新"
            className="flex h-7 w-7 items-center justify-center rounded-sm border border-border text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary disabled:opacity-50"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", busy && "animate-spin")} aria-hidden="true" />
          </button>
          <span className="hidden font-mono text-[10px] tracking-[0.18em] text-muted-foreground/70 sm:block">
            {updatedAt ? `UPD ${updatedAt}` : "AWAIT"}
          </span>
        </div>
      </div>

      {/* —— KPI 五格 —— */}
      {error && !metrics ? (
        <p className="px-5 py-10 text-center text-sm text-muted-foreground">
          指标采集失败（{error}），点击右上角刷新重试
        </p>
      ) : (
        <div className="grid grid-cols-2 divide-border md:grid-cols-3 xl:grid-cols-5 xl:divide-x">
          <MetricTile
            label="主机运行"
            value={metrics ? formatDuration(metrics.uptimeSec) : "——"}
            detail={metrics ? `${metrics.host.platform} · ${metrics.host.cores} 核` : undefined}
          />
          <MetricTile
            label="CPU"
            value={metrics ? `${metrics.cpu.percent}%` : "——"}
            meter={metrics?.cpu.percent}
            detail={metrics ? `Load ${metrics.cpu.loadavg1.toFixed(2)} · ${metrics.host.arch}` : undefined}
            index={1}
          />
          <MetricTile
            label="内存"
            value={metrics ? `${metrics.memory.percent}%` : "——"}
            meter={metrics?.memory.percent}
            detail={
              metrics
                ? `${formatBytes(metrics.memory.usedBytes)} / ${formatBytes(metrics.memory.totalBytes)}`
                : undefined
            }
            index={2}
          />
          <MetricTile
            label="存储"
            value={metrics && metrics.disk.totalBytes > 0 ? `${metrics.disk.percent}%` : "——"}
            meter={metrics?.disk.percent}
            detail={
              metrics
                ? `可用 ${formatBytes(metrics.disk.freeBytes)}${
                    metrics.disk.uploadsBytes != null
                      ? ` · 媒体 ${formatBytes(metrics.disk.uploadsBytes)}`
                      : ""
                  }`
                : undefined
            }
            index={3}
          />
          <MetricTile
            label="数据库"
            value={db?.online ? `${db.latencyMs ?? 0} ms` : "——"}
            detail={db ? (db.version ?? (db.kind === "unknown" ? "未知类型" : db.kind)) : "探活中"}
            statusFlag={
              db
                ? { tone: db.online ? "ok" : "danger", label: db.online ? "在线" : "离线" }
                : undefined
            }
            index={4}
          />
        </div>
      )}
    </section>
  );
}

/** 计量条填充色：占用分阶 群青 → 琥珀(≥70) → 赤(≥85)；轨道恒为同 ramp 浅步 */
function meterColors(percent: number | undefined) {
  if (percent == null) return { fill: "transparent", track: "transparent" };
  if (percent >= 85) return { fill: "hsl(0 76% 68% / 0.9)", track: "hsl(0 76% 68% / 0.14)" };
  if (percent >= 70) return { fill: "hsl(40 72% 64% / 0.9)", track: "hsl(40 72% 64% / 0.14)" };
  return { fill: "hsl(228 84% 68% / 0.9)", track: "hsl(228 84% 68% / 0.14)" };
}

function MetricTile({
  label,
  value,
  detail,
  meter,
  statusFlag,
  index = 0,
}: {
  label: string;
  value: string;
  detail?: string;
  meter?: number;
  statusFlag?: { tone: "ok" | "danger"; label: string };
  index?: number;
}) {
  const colors = meterColors(meter);
  return (
    <div className="flex flex-col gap-2 px-5 py-4">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[10px] tracking-[0.22em] text-muted-foreground">{label}</span>
        {statusFlag && (
          <span className={cn("flag", statusFlag.tone === "ok" ? "flag-ok" : "flag-danger")}>
            <span className="flag-dot" aria-hidden="true" />
            {statusFlag.label}
          </span>
        )}
      </div>
      <p className="text-[26px] font-semibold leading-none tracking-tight">{value}</p>
      {meter != null && (
        <div
          className="h-1 w-full"
          style={{ background: colors.track }}
          role="meter"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={meter}
          aria-label={`${label}占用 ${meter}%`}
        >
          <div
            className="console-fill h-full"
            style={
              {
                width: `${Math.min(100, meter)}%`,
                background: colors.fill,
                "--rise-i": index,
              } as React.CSSProperties
            }
          />
        </div>
      )}
      {detail && (
        <p className="truncate font-mono text-[10px] tracking-wider text-muted-foreground/70">
          {detail}
        </p>
      )}
    </div>
  );
}
