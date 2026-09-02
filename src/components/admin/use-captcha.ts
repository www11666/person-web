"use client";

import { useCallback, useEffect, useState } from "react";

/** react-hook-form 的 setValue 裁剪到验证码两字段，钩子不必感知整个表单形状 */
type SetCaptchaField = (name: "captchaId" | "captchaCode", value: string) => void;

/**
 * 验证码签发状态机（登录 / 注册表单共用）：挂载即向 /api/captcha 取码，
 * captcha.svg 供展示、captchaId 回填表单；每次重签都会清空已填验证码。
 */
export function useCaptcha(setValue: SetCaptchaField) {
  const [captcha, setCaptcha] = useState<{ id: string; svg: string } | null>(null);

  const refreshCaptcha = useCallback(async () => {
    setCaptcha(null);
    setValue("captchaCode", "");
    try {
      const res = await fetch("/api/captcha", { cache: "no-store" });
      const json = await res.json();
      if (json.success && json.data) {
        const next = { id: json.data.id as string, svg: json.data.svg as string };
        setCaptcha(next);
        setValue("captchaId", next.id);
      }
    } catch {
      // 取码失败：留占位，用户可点「换一张」重试
    }
  }, [setValue]);

  useEffect(() => {
    void refreshCaptcha();
  }, [refreshCaptcha]);

  return { captcha, refreshCaptcha };
}
