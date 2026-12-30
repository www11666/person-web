/**
 * NextAuth（Auth.js）配置：前台和后台凭据登录
 */
import { createHash } from "node:crypto";
import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { loginSchema } from "@/lib/validators";
import { extractClientIp, rateLimit } from "@/lib/rate-limit";
import { verifyCaptcha } from "@/lib/captcha.server";
import { isSiteOwner } from "@/lib/site-owner";

/**
 * 验证码错误：next-auth v4 会把 authorize 抛错的消息塞进回跳地址的
 * error 参数并由客户端 signIn 结果原样带回，故以消息体充当错误码，
 * 用于区分「验码不过」与「账号密码不对」。
 */
class CaptchaError extends Error {
  constructor() {
    super("captcha_invalid");
    this.name = "CaptchaError";
  }
}

// 用于拉平「用户不存在」与「密码错误」两种情况的时延，防止基于响应时间的用户名枚举
const DUMMY_PASSWORD_HASH = bcrypt.hashSync("timing-equalization-dummy-password", 10);

// 登录限流参数（15 分钟窗口）
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_BY_IP = 20;
const LOGIN_MAX_BY_USER = 10;

const ownerCredentials = CredentialsProvider({
  name: "站主登录",
  credentials: {
    username: { label: "用户名", type: "text" },
    password: { label: "密码", type: "password" },
    captchaId: { label: "验证码标识", type: "text" },
    captchaCode: { label: "验证码", type: "text" },
  },
  async authorize(credentials, req) {
    const parsed = loginSchema.safeParse(credentials);
    if (!parsed.success) return null;

    const { username, password, captchaId, captchaCode } = parsed.data;

    // 图形验证码先行：不过不入限流计数（避免误输验证码白耗尝试额度）
    if (!verifyCaptcha(captchaId, captchaCode)) throw new CaptchaError();

    const ip = extractClientIp(req?.headers);

    // 登录限流：按 IP 与用户名分别限制，阻断暴力破解
    const ipLimit = rateLimit(`login:ip:${ip}`, LOGIN_MAX_BY_IP, LOGIN_WINDOW_MS);
    const userLimit = rateLimit(`login:user:${username}`, LOGIN_MAX_BY_USER, LOGIN_WINDOW_MS);
    if (!ipLimit.allowed || !userLimit.allowed) {
      throw new Error("login_rate_limited");
    }

    const user = await prisma.user.findUnique({ where: { username } });

    // 无论用户是否存在都执行一次 bcrypt 比较，拉平时延，避免用户名枚举
    const isValid = await bcrypt.compare(password, user?.password ?? DUMMY_PASSWORD_HASH);
    if (!user || !isValid || !isSiteOwner(user)) return null;

    return {
      id: user.id,
      name: user.name,
      username: user.username,
      credentialVersion: createHash("sha256").update(user.password).digest("hex"),
      image: user.avatar,
      role: user.role,
    };
  },
});

export const authOptions: NextAuthOptions = {
  session: {
    strategy: "jwt",
  },
  providers: [ownerCredentials],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.username = user.username;
        token.credentialVersion = user.credentialVersion;
      }
      if (token.id) {
        const dbUser = await prisma.user.findUnique({
          where: { id: token.id },
          select: { role: true, username: true, password: true },
        });
        if (!dbUser || !isSiteOwner(dbUser) || token.credentialVersion !== createHash("sha256").update(dbUser.password).digest("hex")) return {};
        token.role = dbUser.role;
        token.username = dbUser.username;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id ?? "";
        session.user.username = token.username ?? "";
        session.user.role = token.role ?? "USER";
      }
      return session;
    },
  },
  pages: {
    signIn: "/login",
  },
  secret: process.env.NEXTAUTH_SECRET,
};

// 已知的占位符密钥（出现在模板与本地开发配置中）
const PLACEHOLDER_SECRETS = [
  "please-change-me-to-a-random-secret",
  "local-development-secret-change-me-in-production",
  "your-secret-key",
];

/**
 * 校验 NEXTAUTH_SECRET：生产运行时若缺失或仍为占位符则拒绝启动，避免 JWT 可被伪造
 * 构建期（next build）跳过抛出，以免预渲染阶段中断构建
 */
function validateSecret() {
  const secret = process.env.NEXTAUTH_SECRET;
  const isInvalid = !secret || PLACEHOLDER_SECRETS.includes(secret);
  if (!isInvalid) return;

  const message =
    "NEXTAUTH_SECRET 未配置或仍为占位符，请使用 `openssl rand -base64 32` 生成强随机密钥后在 .env 中设置。";
  const isBuild = process.env.NEXT_PHASE === "phase-production-build";
  if (process.env.NODE_ENV === "production" && !isBuild) {
    throw new Error(message);
  }
  console.warn(`[auth] 警告：${message}`);
}

validateSecret();
