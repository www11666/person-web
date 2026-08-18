import type { Metadata } from "next";
import Link from "next/link";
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

  // 构建期（Docker 无数据库）跳过查询；运行时读取站点标题用于品牌区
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
      form={
        <>
          {searchParams.registered === "1" && (
            <div className="mb-5 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-700 dark:text-emerald-400">
              注册成功，请登录
            </div>
          )}
          <LoginForm />
        </>
      }
      footer={
        <p className="text-center font-mono text-xs tracking-wide text-muted-foreground/70">
          没有账号？{" "}
          <Link href="/register" className="font-medium text-primary transition-colors hover:underline">
            立即注册
          </Link>
        </p>
      }
    />
  );
}
