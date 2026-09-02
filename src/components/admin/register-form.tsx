"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { registerSchema } from "@/lib/validators";
import { AuthField } from "@/components/public/auth-field";
import { CaptchaField } from "@/components/public/captcha-field";
import { useCaptcha } from "@/components/admin/use-captcha";

type RegisterFormValues = z.infer<typeof registerSchema>;

export function RegisterForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [errorSeq, setErrorSeq] = useState(0);
  const [loading, setLoading] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { username: "", email: "", password: "", confirmPassword: "", captchaId: "", captchaCode: "" },
  });

  const { captcha, refreshCaptcha } = useCaptcha(setValue);

  async function onSubmit(values: RegisterFormValues) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        // 验证码一次即焚：任何失败都整组重签
        void refreshCaptcha();
        setError(data.error ?? "注册失败，请稍后再试");
        setErrorSeq((s) => s + 1);
        return;
      }

      // 注册成功，跳回登录页让用户手动登录
      router.push("/login?registered=1");
      router.refresh();
    } catch {
      void refreshCaptcha();
      setError("网络异常，请稍后再试");
      setErrorSeq((s) => s + 1);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-6">
      <div className="animate-fade-up auth-d4">
        <AuthField
          id="username"
          label="用户名 · USERNAME"
          placeholder="3-50 位字母、数字或下划线"
          autoComplete="username"
          error={errors.username?.message}
          {...register("username")}
        />
      </div>

      <div className="animate-fade-up auth-d5">
        <AuthField
          id="email"
          label="邮箱 · EMAIL"
          type="email"
          placeholder="you@example.com"
          autoComplete="email"
          error={errors.email?.message}
          {...register("email")}
        />
      </div>

      <div className="animate-fade-up auth-d6">
        <AuthField
          id="password"
          label="密码 · PASSWORD"
          placeholder="至少 8 位"
          autoComplete="new-password"
          reveal
          error={errors.password?.message}
          {...register("password")}
        />
      </div>

      <div className="animate-fade-up auth-d7">
        <AuthField
          id="confirmPassword"
          label="确认密码 · CONFIRM"
          placeholder="再次输入密码"
          autoComplete="new-password"
          reveal
          error={errors.confirmPassword?.message}
          {...register("confirmPassword")}
        />
      </div>

      <div className="animate-fade-up auth-d7">
        <CaptchaField
          id="captchaCode"
          label="验证码 · CAPTCHA"
          placeholder="输入图中字符"
          svg={captcha?.svg ?? null}
          onRefresh={() => void refreshCaptcha()}
          error={errors.captchaCode?.message}
          {...register("captchaCode")}
        />
      </div>

      {error && (
        <p key={errorSeq} role="alert" className="auth-note auth-note--error auth-shake">
          {error}
        </p>
      )}

      <div className="animate-fade-up auth-d8">
        <button type="submit" className="auth-btn" disabled={loading} aria-busy={loading}>
          {loading && (
            <svg
              className="h-4 w-4 shrink-0 animate-spin"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
            >
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
              />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
              />
            </svg>
          )}
          {loading ? "落笔中" : "注册"}
        </button>
      </div>
    </form>
  );
}
