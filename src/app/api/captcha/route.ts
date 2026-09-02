/**
 * 图形验证码签发：返回一次性 id 与内联 SVG，供登录 / 注册表单展示
 */
import { generateCaptcha } from "@/lib/captcha.server";
import { ok, fail } from "@/lib/api";
import { extractClientIp, rateLimit } from "@/lib/rate-limit";

// 每次请求都必须签发新码，禁止路由级缓存
export const dynamic = "force-dynamic";

// 签发限流（1 分钟窗口，按 IP）：签发要跑 crypto + SVG 生成，挡脚本在无认证端点上空转
const CAPTCHA_WINDOW_MS = 60 * 1000;
const CAPTCHA_MAX_BY_IP = 20;

export async function GET(request: Request) {
  const ip = extractClientIp(request.headers);
  if (!rateLimit(`captcha:ip:${ip}`, CAPTCHA_MAX_BY_IP, CAPTCHA_WINDOW_MS).allowed) {
    return fail("请求过于频繁，请稍后再试", 429);
  }
  return ok(generateCaptcha());
}
