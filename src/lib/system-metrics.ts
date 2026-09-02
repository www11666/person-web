/**
 * 系统指标 · 纯函数与类型（客户端安全，禁止引入 node 内建模块）。
 * 采集副作用（os/fs/prisma）在 system-metrics.server.ts，API 路由从那边取数。
 */

export type CpuSample = { idle: number; total: number };

export type SystemMetrics = {
  collectedAt: string;
  host: { hostname: string; platform: string; arch: string; release: string; cores: number };
  runtime: { nodeVersion: string; processUptimeSec: number };
  /** 宿主开机时长（容器内即宿主机视角） */
  uptimeSec: number;
  cpu: { percent: number; loadavg1: number };
  memory: { totalBytes: number; usedBytes: number; percent: number; rssBytes: number };
  disk: { totalBytes: number; freeBytes: number; percent: number; uploadsBytes: number | null };
  db: {
    online: boolean;
    latencyMs: number | null;
    kind: "sqlite" | "postgresql" | "unknown";
    version: string | null;
  };
};

// —— 纯函数（有单测） ————————————————————————————————

/** 秒 → 中文时长：天级「3天2小时」/ 时级「2小时6分」/ 分级「1分30秒」/「45秒」 */
export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  if (s === 0) return "0秒";
  const days = Math.floor(s / 86400);
  if (days > 0) return `${days}天${Math.floor((s % 86400) / 3600)}小时`;
  const hours = Math.floor(s / 3600);
  if (hours > 0) return `${hours}小时${Math.floor((s % 3600) / 60)}分`;
  const minutes = Math.floor(s / 60);
  if (minutes > 0) return `${minutes}分${s % 60}秒`;
  return `${s}秒`;
}

/** 字节 → 「1.9 GB」样式：1024 进制，1 位小数并去掉尾随 .0 */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let value = bytes;
  let unit = -1;
  do {
    value /= 1024;
    unit += 1;
  } while (value >= 1024 && unit < units.length - 1);
  const text = value.toFixed(1).replace(/\.0$/, "");
  return `${text} ${units[unit]}`;
}

/** used/total 百分比，四舍五入到 1 位小数，夹取 [0,100]；total 非正时返回 0 */
export function percentUsed(used: number, total: number): number {
  if (total <= 0 || used <= 0) return 0;
  return Math.min(100, Math.round((used / total) * 1000) / 10);
}

/** 两次 CPU 采样差值 → 占用率百分比（1 位小数，夹取 [0,100]） */
export function cpuPercent(a: CpuSample, b: CpuSample): number {
  const idle = b.idle - a.idle;
  const total = b.total - a.total;
  if (total <= 0 || idle < 0) return 0;
  return Math.min(100, Math.round((1 - idle / total) * 1000) / 10);
}
