/**
 * 系统指标采集副作用：宿主资源（os/fs）+ 数据库探活，仅供服务端（API 路由）使用。
 * 各采集子系统彼此独立 try/catch，单项失败降级而非整体报错。
 * 纯函数与类型在 ./system-metrics（客户端安全），此处不得被客户端组件导入。
 */
import os from "node:os";
import { statfs, readdir, stat } from "node:fs/promises";
import path from "node:path";
import { prisma } from "@/lib/prisma";
import { cpuPercent, percentUsed, type CpuSample, type SystemMetrics } from "./system-metrics";

/** 从 os.cpus() 取一次累计时间片样本 */
function takeCpuSample(): CpuSample {
  let idle = 0;
  let total = 0;
  for (const cpu of os.cpus()) {
    idle += cpu.times.idle;
    total += cpu.times.idle + cpu.times.user + cpu.times.nice + cpu.times.sys + cpu.times.irq;
  }
  return { idle, total };
}

/** 间隔采样求 CPU 占用率；采样失败返回 0 */
async function sampleCpuPercent(sampleMs: number): Promise<number> {
  try {
    const a = takeCpuSample();
    await new Promise((resolve) => setTimeout(resolve, sampleMs));
    return cpuPercent(a, takeCpuSample());
  } catch {
    return 0;
  }
}

/** 目标目录所在卷容量；不可得（旧内核/权限）返回 null */
async function readDisk(dir: string) {
  try {
    const fsStat = await statfs(dir);
    const blockSize = Number(fsStat.bsize);
    const totalBytes = Number(fsStat.blocks) * blockSize;
    const freeBytes = Number(fsStat.bavail) * blockSize;
    return { totalBytes, freeBytes, percent: percentUsed(totalBytes - freeBytes, totalBytes) };
  } catch {
    return null;
  }
}

/** 递归累计 uploads 目录体积（媒体文件落在本地卷）；目录不存在返回 null */
async function readUploadsBytes(dir: string): Promise<number | null> {
  try {
    let total = 0;
    const walk = async (current: string) => {
      const entries = await readdir(current, { withFileTypes: true });
      for (const entry of entries) {
        const child = path.join(current, entry.name);
        if (entry.isDirectory()) {
          await walk(child);
        } else if (entry.isFile()) {
          total += (await stat(child)).size;
        }
      }
    };
    await walk(dir);
    return total;
  } catch {
    return null;
  }
}

/** 按连接串判断数据库类型 */
function dbKind(): "sqlite" | "postgresql" | "unknown" {
  const url = process.env.DATABASE_URL ?? "";
  if (url.startsWith("postgres")) return "postgresql";
  if (url.startsWith("file:")) return "sqlite";
  return "unknown";
}

/** 探活 + 延迟 + 版本号；任何一步失败都归为 offline，不抛出 */
async function probeDb() {
  const kind = dbKind();
  try {
    const start = performance.now();
    await prisma.$queryRaw`SELECT 1`;
    const latencyMs = Math.round(performance.now() - start);
    let version: string | null = null;
    try {
      if (kind === "postgresql") {
        const rows = await prisma.$queryRaw<{ v: string }[]>`SELECT version() AS v`;
        version = rows[0]?.v?.match(/^PostgreSQL [\d.]+/)?.[0] ?? null;
      } else if (kind === "sqlite") {
        const rows = await prisma.$queryRaw<{ v: string }[]>`SELECT sqlite_version() AS v`;
        version = rows[0]?.v ? `SQLite ${rows[0].v}` : null;
      }
    } catch {
      version = null;
    }
    return { online: true, latencyMs, kind, version };
  } catch {
    return { online: false, latencyMs: null, kind, version: null };
  }
}

/** 汇总一次完整指标快照 */
export async function collectMetrics(): Promise<SystemMetrics> {
  // uploads 目录树逐文件 stat 开销大，与 CPU/磁盘采样并行而不是串行等在前者之后
  const [cpuPercentValue, disk, uploadsBytes] = await Promise.all([
    sampleCpuPercent(200),
    readDisk(process.cwd()),
    readUploadsBytes(path.join(process.cwd(), "public", "uploads")),
  ]);
  const totalMem = os.totalmem();
  const freeMem = os.freemem();
  return {
    collectedAt: new Date().toISOString(),
    host: {
      hostname: os.hostname(),
      platform: os.platform(),
      arch: os.arch(),
      release: os.release(),
      cores: os.cpus().length,
    },
    runtime: {
      nodeVersion: process.version,
      processUptimeSec: Math.round(process.uptime()),
    },
    uptimeSec: os.uptime(),
    cpu: { percent: cpuPercentValue, loadavg1: os.loadavg()[0] },
    memory: {
      totalBytes: totalMem,
      usedBytes: totalMem - freeMem,
      percent: percentUsed(totalMem - freeMem, totalMem),
      rssBytes: process.memoryUsage().rss,
    },
    disk: {
      totalBytes: disk?.totalBytes ?? 0,
      freeBytes: disk?.freeBytes ?? 0,
      percent: disk?.percent ?? 0,
      uploadsBytes,
    },
    db: await probeDb(),
  };
}

// 快照短缓存：架构页 10s 轮询与多开标签页共用同一次采集，避免高频重复走 uploads 目录树
const METRICS_TTL_MS = 5_000;
let metricsCache: { at: number; metrics: SystemMetrics } | null = null;

/** 带 5s TTL 缓存的指标快照（API 轮询入口） */
export async function collectMetricsCached(): Promise<SystemMetrics> {
  if (metricsCache && Date.now() - metricsCache.at < METRICS_TTL_MS) {
    return metricsCache.metrics;
  }
  const metrics = await collectMetrics();
  metricsCache = { at: Date.now(), metrics };
  return metrics;
}
