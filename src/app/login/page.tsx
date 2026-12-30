import type { Metadata } from "next";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { LoginForm } from "@/components/admin/login-form";
import { AuthShell } from "@/components/public/auth-shell";
import { LoginAccountChoice } from "@/components/public/login-account-choice";

export const metadata: Metadata = { title: "登录" };

export default async function LoginPage({ searchParams: queryParams }: { searchParams: Promise<{ callbackUrl?: string | string[] }> }) {
  const searchParams = await queryParams;
  const session = await getServerSession(authOptions);
  const username = session?.user.username;
  const callbackUrl = typeof searchParams.callbackUrl === "string" ? searchParams.callbackUrl : null;

  return (
    <AuthShell
      title="登录"
      form={username ? <LoginAccountChoice username={username} callbackUrl={callbackUrl} /> : <LoginForm />}
    />
  );
}
