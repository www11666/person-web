/**
 * 开放注册：创建普通用户（role: USER）
 * 注意：不能放在 /api/auth/register 下，会被 NextAuth 的 [...nextauth] 通配路由吞掉
 */
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { registerSchema } from "@/lib/validators";
import {
  ok,
  fail,
  readJsonBody,
  handleApiError,
  isUniqueConstraintError,
} from "@/lib/api";
import { extractClientIp, rateLimit } from "@/lib/rate-limit";
import { verifyCaptcha } from "@/lib/captcha.server";

// 注册限流参数（1 小时窗口，按 IP）
const REGISTER_WINDOW_MS = 60 * 60 * 1000;
const REGISTER_MAX_BY_IP = 10;

export async function POST(request: Request) {
  const bodyResult = await readJsonBody(request);
  if (!bodyResult.ok) return bodyResult.response;

  const parsed = registerSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "参数错误", 400);
  }

  const { username, email, password, captchaId, captchaCode } = parsed.data;

  // 图形验证码先行：不过不入注册限流计数
  if (!verifyCaptcha(captchaId, captchaCode)) {
    return fail("验证码错误或已过期，请重试", 400);
  }

  // 按 IP 限流，阻断批量注册
  const ip = extractClientIp(request.headers);
  const ipLimit = rateLimit(`register:ip:${ip}`, REGISTER_MAX_BY_IP, REGISTER_WINDOW_MS);
  if (!ipLimit.allowed) return fail("注册过于频繁，请稍后再试", 429);

  try {
    const passwordHash = await bcrypt.hash(password, 10);
    await prisma.user.create({
      data: {
        username,
        email,
        password: passwordHash,
        name: username,
        role: "USER",
      },
    });
    return ok({ username });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      // 区分冲突字段：用户名还是邮箱
      const existing = await prisma.user.findFirst({
        where: { OR: [{ username }, { email }] },
        select: { username: true, email: true },
      });
      if (existing?.username === username) return fail("用户名已被占用", 409);
      return fail("该邮箱已被注册", 409);
    }
    return handleApiError(error);
  }
}
