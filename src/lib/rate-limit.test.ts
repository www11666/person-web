/**
 * 内存限流与客户端 IP 提取的单测
 */
import { rateLimit, extractClientIp } from "./rate-limit";

describe("rateLimit", () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date("2026-09-02T12:00:00Z"));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("窗口内放行直至额度用尽", () => {
    const key = "login:ip:1.2.3.4";
    expect(rateLimit(key, 2, 60_000).allowed).toBe(true);
    expect(rateLimit(key, 2, 60_000).allowed).toBe(true);
    const blocked = rateLimit(key, 2, 60_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterMs).toBeGreaterThan(0);
  });

  it("不同维度各自计数", () => {
    expect(rateLimit("login:ip:1.1.1.1", 1, 60_000).allowed).toBe(true);
    expect(rateLimit("login:ip:1.1.1.1", 1, 60_000).allowed).toBe(false);
    // 同 IP 不同用途互不影响
    expect(rateLimit("login:user:alice", 1, 60_000).allowed).toBe(true);
  });

  it("窗口过期后重新计数", () => {
    const key = "register:ip:2.2.2.2";
    expect(rateLimit(key, 1, 60_000).allowed).toBe(true);
    expect(rateLimit(key, 1, 60_000).allowed).toBe(false);
    jest.advanceTimersByTime(60_001);
    expect(rateLimit(key, 1, 60_000).allowed).toBe(true);
  });
});

describe("extractClientIp", () => {
  const originalTrust = process.env.TRUST_PROXY;

  afterEach(() => {
    if (originalTrust === undefined) delete process.env.TRUST_PROXY;
    else process.env.TRUST_PROXY = originalTrust;
  });

  it("未开启 TRUST_PROXY 时不读转发头（防伪头轮换绕限流）", () => {
    delete process.env.TRUST_PROXY;
    const headers = new Headers({ "x-forwarded-for": "9.9.9.9, 10.0.0.1" });
    expect(extractClientIp(headers)).toBe("unknown");
    expect(extractClientIp(undefined)).toBe("unknown");
  });

  it.each(["true", "1", "yes", "TRUE"])("TRUST_PROXY=%s 时取 XFF 首段", (value) => {
    process.env.TRUST_PROXY = value;
    const headers = new Headers({ "x-forwarded-for": "9.9.9.9, 10.0.0.1" });
    expect(extractClientIp(headers)).toBe("9.9.9.9");
  });

  it("开启信任后回退 x-real-ip 与 unknown", () => {
    process.env.TRUST_PROXY = "true";
    expect(extractClientIp(new Headers({ "x-real-ip": "8.8.8.8" }))).toBe("8.8.8.8");
    expect(extractClientIp(new Headers())).toBe("unknown");
  });
});
