"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { loginDestination } from "@/lib/login-destination";
import { loginSchema } from "@/lib/validators";
import { AuthField } from "@/components/public/auth-field";
import { CaptchaField } from "@/components/public/captcha-field";
import { useCaptcha } from "@/components/admin/use-captcha";

type LoginFormValues = z.infer<typeof loginSchema>;

export function LoginForm({ focusUsername = false }: { focusUsername?: boolean }) {
  const [error, setError] = useState<string | null>(null);
  const [errorSeq, setErrorSeq] = useState(0);
  const [loading, setLoading] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    setFocus,
    formState: { errors },
  } = useForm<z.input<typeof loginSchema>, unknown, LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { username: "", password: "", captchaId: "", captchaCode: "" },
  });

  const { captcha, captchaError, refreshCaptcha } = useCaptcha(setValue);

  async function onSubmit(values: LoginFormValues) {
    if (loading || !captcha) return;
    setLoading(true);
    setError(null);
    try {
      const result = await signIn("credentials", {
        username: values.username,
        password: values.password,
        captchaId: values.captchaId,
        captchaCode: values.captchaCode,
        redirect: false,
      });

      if (!result?.ok || result.error) {
        if (!result) throw new Error("Login request failed");
        void refreshCaptcha();
        const invalidCaptcha = result.error === "captcha_invalid";
        setError(result.error === "login_rate_limited" ? "登录尝试过多，请在 15 分钟后重试。" : invalidCaptcha ? "验证码错误或已过期，请输入新验证码。" : "用户名或密码错误");
        setErrorSeq(s => s + 1);
        if (invalidCaptcha) setFocus("captchaCode");
        setLoading(false);
        return;
      }

      const callbackUrl = new URLSearchParams(window.location.search).get("callbackUrl");
      window.location.assign(loginDestination(callbackUrl, window.location.origin, "/"));
    } catch {
      setError("暂时无法登录，请检查网络后重试。");
      setErrorSeq(s => s + 1);
      void refreshCaptcha();
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-7">
      <div className="animate-fade-up auth-d4">
        <AuthField
          id="username"
          label="用户名"
          placeholder="请输入用户名"
          autoComplete="username"
          autoFocus={focusUsername}
          error={errors.username?.message}
          {...register("username")}
        />
      </div>

      <div className="animate-fade-up auth-d5">
        <AuthField
          id="password"
          label="密码"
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
          label="验证码"
          placeholder="输入图中字符"
          svg={captcha?.svg ?? null}
          loadError={captchaError}
          refreshDisabled={loading || (!captcha && !captchaError)}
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
        <button type="submit" className="auth-btn" disabled={loading || !captcha} aria-busy={loading}>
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
          {loading ? "登录中…" : "登录"}
        </button>
      </div>
    </form>
  );
}
