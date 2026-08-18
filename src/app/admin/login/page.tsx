import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import Link from "next/link";
import { authOptions } from "@/lib/auth";
import { LoginForm } from "@/components/admin/login-form";

export const metadata: Metadata = {
  title: "管理员登录",
};

export default async function AdminLoginPage() {
  const session = await getServerSession(authOptions);
  // 仅 ADMIN 才跳后台；非 ADMIN 或旧会话（无 role）留在本页以便重新登录
  if (session?.user.role === "ADMIN") redirect("/admin/dashboard");

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/40 px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <span className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-xl font-bold text-primary-foreground">
            B
          </span>
          <h1 className="text-2xl font-bold tracking-tight">博客管理后台</h1>
          <p className="mt-1 text-sm text-muted-foreground">请登录以继续</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
          <LoginForm />
        </div>
        <p className="mt-6 text-center text-sm text-muted-foreground">
          <Link href="/" className="transition-colors hover:text-primary">
            ← 返回前台
          </Link>
        </p>
      </div>
    </div>
  );
}
