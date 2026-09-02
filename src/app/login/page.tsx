import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { LoginForm } from "@/components/admin/login-form";
import { AuthShell } from "@/components/public/auth-shell";

export const metadata: Metadata = {
  title: "登录",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: { registered?: string };
}) {
  const session = await getServerSession(authOptions);
  // 旧会话（升级前签发的 JWT）无 role 字段，放行以便重新登录刷新 token
  if (session && session.user.role) redirect("/");

  // 构建期（Docker 无数据库）跳过查询；运行时读取站点标题
  const isBuild = process.env.NEXT_PHASE === "phase-production-build";
  const setting = isBuild
    ? null
    : await prisma.siteSetting.findUnique({ where: { id: "singleton" } });
  const siteTitle = setting?.siteTitle ?? "我的博客";

  return (
    <AuthShell
      siteTitle={siteTitle}
      title="登录"
      description="输入账号密码，登录后即可浏览网站内容"
      tab="身份核验 · SIGN IN"
      brandKicker="WELCOME BACK"
      brandVerse="旧笺未远 · 灯下重逢"
      assurance="密码经 bcrypt 单向加密校验 · 异常尝试将触发限流"
      switchTo={{ pre: "没有账号？", href: "/register", label: "创建账号" }}
      form={
        <>
          {searchParams.registered === "1" && (
            <p className="auth-note auth-note--ok mb-7 animate-fade-up">注册成功，请登录</p>
          )}
          <LoginForm />
        </>
      }
    />
  );
}
