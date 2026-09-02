"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { loginSchema } from "@/lib/validators";
import { AuthField } from "@/components/public/auth-field";
import { CaptchaField } from "@/components/public/captcha-field";
import { useCaptcha } from "@/components/admin/use-captcha";

type LoginFormValues = z.infer<typeof loginSchema>;

export function LoginForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [errorSeq, setErrorSeq] = useState(0);
  const [loading, setLoading] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { username: "", password: "", captchaId: "", captchaCode: "" },
  });

  const { captcha, refreshCaptcha } = useCaptcha(setValue);

  async function onSubmit(values: LoginFormValues) {
    setLoading(true);
    setError(null);
    const result = await signIn("credentials", {
      username: values.username,
      password: values.password,
      captchaId: values.captchaId,
      captchaCode: values.captchaCode,
      redirect: false,
    });
    setLoading(false);

    if (result?.error) {
      // 验证码一次即焚：任何失败都整组重签
      void refreshCaptcha();
      setError(
        result.error === "captcha_invalid" ? "验证码错误或已过期，请重试" : "用户名或密码错误"
      );
      setErrorSeq((s) => s + 1);
      return;
    }

    // 尊重登录前访问的原始地址（中间件会附带 callbackUrl），并校验为站内路径以防开放重定向
    const callbackUrl = new URLSearchParams(window.location.search).get("callbackUrl");
    router.push(callbackUrl && callbackUrl.startsWith("/") ? callbackUrl : "/");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-7">
      <div className="animate-fade-up auth-d4">
        <AuthField
          id="username"
          label="用户名 · USERNAME"
          placeholder="请输入用户名"
          autoComplete="username"
          error={errors.username?.message}
          {...register("username")}
        />
      </div>

      <div className="animate-fade-up auth-d5">
        <AuthField
          id="password"
          label="密码 · PASSWORD"
          placeholder="请输入密码"
          autoComplete="current-password"
          reveal
          error={errors.password?.message}
          {...register("password")}
        />
      </div>

      <div className="animate-fade-up auth-d5">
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

      <div className="animate-fade-up auth-d6">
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
          {loading ? "验印中" : "登录"}
        </button>
      </div>
    </form>
  );
}
