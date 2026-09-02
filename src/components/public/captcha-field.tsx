"use client";

import { forwardRef, type InputHTMLAttributes } from "react";
import { RotateCcw } from "lucide-react";

/**
 * 认证扉页的图形验证码字段：复用 auth-field 的 mono 小签 + 下划线语汇，
 * 下划线只属于输入行；签到图装进右端虚线邮戳签（服务端内联 SVG，
 * currentColor 随明暗主题）。签图与刷新由表单组件持有（失败后需整组重签），
 * 本件只负责展示与录入。
 */
interface CaptchaFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  /** 服务端签发的内联 SVG；null = 签发中 */
  svg: string | null;
  onRefresh: () => void;
  error?: string;
}

export const CaptchaField = forwardRef<HTMLInputElement, CaptchaFieldProps>(
  function CaptchaField({ label, svg, onRefresh, error, id, ...props }, ref) {
    return (
      <div className="auth-field">
        <label htmlFor={id} className="auth-field-label">
          {label}
        </label>
        <div className="auth-captcha-row">
          {/* 下划线只属于输入行 */}
          <span className="auth-captcha-inputwrap">
            <input
              ref={ref}
              id={id}
              type="text"
              className="auth-field-input auth-captcha-input"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? `${id}-error` : undefined}
              {...props}
            />
            <span className="auth-field-line" aria-hidden="true" />
          </span>
          {/* 签到图装进虚线邮戳签；签发中给占位防跳版 */}
          <span className="auth-captcha-chip">
            {svg ? (
              <span
                className="auth-captcha-img"
                aria-hidden="true"
                dangerouslySetInnerHTML={{ __html: svg }}
              />
            ) : (
              <span className="auth-captcha-img">
                <span className="auth-captcha-placeholder" />
              </span>
            )}
            <button
              type="button"
              className="auth-captcha-refresh"
              onClick={onRefresh}
              aria-label="换一张验证码"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
            </button>
          </span>
        </div>
        {error && (
          <p id={`${id}-error`} className="auth-field-error">
            {error}
          </p>
        )}
      </div>
    );
  }
);
