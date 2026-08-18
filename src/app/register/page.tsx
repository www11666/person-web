import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { RegisterForm } from "@/components/admin/register-form";
import { AuthShell } from "@/components/public/auth-shell";

export const metadata: Metadata = {
  title: "注册",
};

export default async function RegisterPage() {
  const session = await getServerSession(authOptions);
  // 已登录（含角色）用户无需注册，直接回首页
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
      title="注册"
      description="创建账号，注册后即可浏览网站内容"
      tagline="加入我们，开始浏览与记录。"
      form={<RegisterForm />}
      footer={
        <p className="text-center font-mono text-xs tracking-wide text-muted-foreground/70">
          已有账号？{" "}
          <Link href="/login" className="font-medium text-primary transition-colors hover:underline">
            去登录
          </Link>
        </p>
      }
    />
  );
}
