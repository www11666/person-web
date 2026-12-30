"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** react-hook-form 的 setValue 裁剪到验证码两字段，钩子不必感知整个表单形状 */
type SetCaptchaField = (name: "captchaId" | "captchaCode", value: string) => void;

/**
 * 验证码签发状态机（登录 / 注册表单共用）：挂载即向 /api/captcha 取码，
 * captcha.svg 供展示、captchaId 回填表单；每次重签都会清空已填验证码。
 */
export function useCaptcha(setValue: SetCaptchaField) {
  const [captcha, setCaptcha] = useState<{ id: string; svg: string } | null>(null);

  const pending = useRef<AbortController>();
  const [captchaError, setCaptchaError] = useState<string | null>(null);
  const refreshCaptcha = useCallback(async () => {
    pending.current?.abort();
    const request = new AbortController();
    pending.current = request;
    setCaptcha(null);
    setCaptchaError(null);
    setValue("captchaId", "");
    setValue("captchaCode", "");
    try {
      const res = await fetch("/api/captcha", { cache: "no-store", signal: request.signal });
      const json = await res.json();
      if (!res.ok || !json.success || !json.data?.id || !json.data?.svg) {
        throw new Error("验证码加载失败，请点击「换一张」重试。");
      }
      if (request.signal.aborted) return;
      setValue("captchaId", json.data.id);
      setCaptcha({ id: json.data.id, svg: json.data.svg });
    } catch {
      if (!request.signal.aborted) setCaptchaError("验证码加载失败，请点击「换一张」重试。");
    }
  }, [setValue]);

  useEffect(() => {
    void refreshCaptcha();
    const stop = () => pending.current?.abort();
    return stop;
  }, [refreshCaptcha]);

  return { captcha, captchaError, refreshCaptcha };
}
