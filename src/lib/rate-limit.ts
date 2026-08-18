/**
 * 内存级登录限流（固定窗口）
 * 适用于单实例部署（Docker 长驻进程）；多实例横向扩展时需换用 Redis 等共享存储
 */

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();

/** 清理已过期条目，避免 Map 无限增长 */
function prune(now: number) {
  buckets.forEach((entry, key) => {
    if (entry.resetAt <= now) buckets.delete(key);
  });
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterMs: number;
}

/**
 * 记录一次访问并判断是否放行
 * @param key 限流维度（如 `login:ip:1.2.3.4`）
 * @param maxAttempts 窗口内最大次数
 * @param windowMs 窗口时长（毫秒）
 */
export function rateLimit(
  key: string,
  maxAttempts: number,
  windowMs: number
): RateLimitResult {
  const now = Date.now();
  prune(now);

  const entry = buckets.get(key);
  if (!entry || entry.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: maxAttempts - 1, retryAfterMs: 0 };
  }

  entry.count += 1;
  const remaining = maxAttempts - entry.count;
  if (remaining >= 0) {
    return { allowed: true, remaining, retryAfterMs: 0 };
  }

  return {
    allowed: false,
    remaining: 0,
    retryAfterMs: Math.max(0, entry.resetAt - now),
  };
}
