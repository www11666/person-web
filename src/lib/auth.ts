/**
 * NextAuth（Auth.js）配置：管理员凭据登录
 */
import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { loginSchema } from "@/lib/validators";
import { rateLimit } from "@/lib/rate-limit";

// 用于拉平「用户不存在」与「密码错误」两种情况的时延，防止基于响应时间的用户名枚举
const DUMMY_PASSWORD_HASH = bcrypt.hashSync("timing-equalization-dummy-password", 10);

// 登录限流参数（15 分钟窗口）
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_BY_IP = 20;
const LOGIN_MAX_BY_USER = 10;

/** 从 NextAuth 请求上下文中提取客户端 IP（优先取反向代理转发头） */
function extractClientIp(
  req: { headers?: Record<string, string | string[] | undefined> } | undefined
): string {
  const headers = req?.headers ?? {};
  const raw = headers["x-forwarded-for"] ?? headers["x-real-ip"];
  const first = Array.isArray(raw) ? raw[0] : raw;
  const value = typeof first === "string" ? first : undefined;
  return value?.split(",")[0]?.trim() || "unknown";
}

export const authOptions: NextAuthOptions = {
  session: {
    strategy: "jwt",
  },
  providers: [
    CredentialsProvider({
      name: "管理员登录",
      credentials: {
        username: { label: "用户名", type: "text" },
        password: { label: "密码", type: "password" },
      },
      async authorize(credentials, req) {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const { username, password } = parsed.data;
        const ip = extractClientIp(req);

        // 登录限流：按 IP 与用户名分别限制，阻断暴力破解
        const ipLimit = rateLimit(`login:ip:${ip}`, LOGIN_MAX_BY_IP, LOGIN_WINDOW_MS);
        const userLimit = rateLimit(`login:user:${username}`, LOGIN_MAX_BY_USER, LOGIN_WINDOW_MS);
        if (!ipLimit.allowed || !userLimit.allowed) {
          console.warn("[auth] 登录尝试被限流：", { ip, username });
          return null;
        }

        const user = await prisma.user.findUnique({ where: { username } });

        // 无论用户是否存在都执行一次 bcrypt 比较，拉平时延，避免用户名枚举
        const isValid = await bcrypt.compare(password, user?.password ?? DUMMY_PASSWORD_HASH);
        if (!user || !isValid) return null;

        return {
          id: user.id,
          name: user.name,
          username: user.username,
          image: user.avatar,
          role: user.role,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      // 登录 / 注册时写入身份标识；每次请求从数据库重读角色，保证降级 / 删除立即生效（而非等 JWT 过期）
      if (user) {
        token.id = user.id;
        token.username = user.username;
      }
      if (token.id) {
        const dbUser = await prisma.user.findUnique({
          where: { id: token.id },
          select: { role: true, username: true },
        });
        // 用户被删除时回退 USER（安全默认）；角色以数据库为准
        token.role = dbUser?.role ?? "USER";
        token.username = dbUser?.username ?? token.username;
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
    signIn: "/admin/login",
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
