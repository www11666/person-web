import { NextRequest, NextResponse } from "next/server";

/**
 * 访客 IP → IANA 时区。状态栏右侧的动态时区数据源。
 * 走 ip-api.com 免费档(限 45 次/分,按出口 IP 计),按访客 IP 做进程内缓存,
 * 一小时内同一访客只查一次;查不到/内网 IP 返回 null,客户端回退浏览器时区。
 * 由服务端转发查询,顺带绕开免费档仅 HTTP 的限制(站点可走 HTTPS)。
 */
const CACHE_TTL_MS = 60 * 60 * 1000;
const geoCache = new Map<string, { timezone: string | null; expiresAt: number }>();

function isPrivateIp(ip: string): boolean {
  return (
    !ip ||
    ip === "::1" ||
    ip.startsWith("127.") ||
    ip.startsWith("10.") ||
    ip.startsWith("192.168.") ||
    ip.startsWith("169.254.") ||
    ip.startsWith("fc") ||
    ip.startsWith("fd") ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(ip)
  );
}

export async function GET(req: NextRequest) {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip")?.trim() ||
    "";

  if (isPrivateIp(ip)) {
    return NextResponse.json({ timezone: null });
  }

  const hit = geoCache.get(ip);
  if (hit && hit.expiresAt > Date.now()) {
    return NextResponse.json({ timezone: hit.timezone });
  }

  let timezone: string | null = null;
  try {
    const res = await fetch(
      `http://ip-api.com/json/${encodeURIComponent(ip)}?fields=status,timezone`,
      { signal: AbortSignal.timeout(3000), cache: "no-store" },
    );
    if (res.ok) {
      const data = (await res.json()) as { status?: string; timezone?: string };
      if (data.status === "success" && data.timezone) timezone = data.timezone;
    }
  } catch {
    // 查询失败按无结果处理,客户端回退浏览器时区
  }

  geoCache.set(ip, { timezone, expiresAt: Date.now() + CACHE_TTL_MS });
  return NextResponse.json({ timezone });
}
