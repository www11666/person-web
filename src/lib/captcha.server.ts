/**
 * 图形验证码（数字字母）：服务端签发内联 SVG + 内存存取。
 * 一次性（校验即销毁）、5 分钟过期、容量封顶防内存滥用。
 * 含模块级可变状态与 node:crypto，仅限服务端引用；客户端经 /api/captcha 间接取图。
 */
import { randomInt, randomUUID } from "node:crypto";

// 去除 0 O 1 I L 等易混字符，降低辨认识误
const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 4;
const TTL_MS = 5 * 60 * 1000;
/** 存量上限：超限时先清过期，仍满则丢弃最旧签发 */
const STORE_MAX = 5000;

type CaptchaStore = Map<string, { code: string; expires: number }>;
const processState = globalThis as typeof globalThis & { siteCaptchaStore?: CaptchaStore };
const store = processState.siteCaptchaStore ??= new Map();

function sweep() {
  const now = Date.now();
  store.forEach((entry, id) => {
    if (entry.expires <= now) store.delete(id);
  });
  while (store.size >= STORE_MAX) {
    const oldest = store.keys().next().value;
    if (oldest === undefined) break;
    store.delete(oldest);
  }
}

/** 区间内随机整数 [min, max)，供字距与扰动取值 */
function jitter(min: number, max: number): number {
  return randomInt(min * 10, max * 10) / 10;
}

/** 把字符码渲染成内联 SVG：统一字号小幅错位，干扰线走字底不穿字，颜色走 currentColor 以适配明暗主题 */
function renderCaptchaSvg(code: string): string {
  const W = 96;
  const H = 34;
  const step = (W - 26) / code.length;

  const glyphs = code.split("").map((ch, i) => {
    const x = 13 + step * i + jitter(-1, 2);
    const y = 23 + jitter(-1.5, 1.5);
    const rotate = jitter(-10, 10);
    return (
      `<text x="${x}" y="${y}" transform="rotate(${rotate} ${x} ${y})"` +
      ` font-size="22" fill="currentColor" fill-opacity="0.82"` +
      ` font-family="var(--font-mono), ui-monospace, monospace" font-weight="600"` +
      ` text-anchor="middle">${ch}</text>`
    );
  });

  // 一道浅弧垫在字底 + 三两粒墨点，够扰机不碍眼
  const noise =
    `<path d="M6 ${jitter(27, 30)} C ${jitter(28, 44)} ${jitter(24, 31)}, ` +
    `${jitter(52, 68)} ${jitter(26, 32)}, ${W - 6} ${jitter(25, 31)}"` +
    ` stroke="currentColor" stroke-opacity="0.2" fill="none" stroke-width="1"/>` +
    `<circle cx="${jitter(8, 20)}" cy="${jitter(7, 12)}" r="0.9" fill="currentColor" fill-opacity="0.3"/>` +
    `<circle cx="${jitter(40, 56)}" cy="${jitter(5, 10)}" r="0.8" fill="currentColor" fill-opacity="0.26"/>` +
    `<circle cx="${jitter(76, 90)}" cy="${jitter(26, 31)}" r="0.9" fill="currentColor" fill-opacity="0.3"/>`;

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"` +
    ` viewBox="0 0 ${W} ${H}" aria-hidden="true" focusable="false">` +
    `${noise}${glyphs.join("")}</svg>`
  );
}

/** 签发一张验证码：返回一次性 id 与内联 SVG */
export function generateCaptcha(): { id: string; svg: string } {
  sweep();
  let code = "";
  for (let i = 0; i < CODE_LENGTH; i++) {
    code += CODE_CHARS[randomInt(CODE_CHARS.length)];
  }
  const id = randomUUID();
  store.set(id, { code, expires: Date.now() + TTL_MS });
  return { id, svg: renderCaptchaSvg(code) };
}

/** 校验：不区分大小写，无论对错均销毁（一次性），过期或未知 id 一律不通过 */
export function verifyCaptcha(id: unknown, input: unknown): boolean {
  if (typeof id !== "string" || typeof input !== "string") return false;
  const entry = store.get(id);
  store.delete(id);
  if (!entry || entry.expires <= Date.now()) return false;
  return entry.code === input.trim().toUpperCase();
}
