"use client";

import { forwardRef, type InputHTMLAttributes } from "react";


interface CaptchaFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  /** 服务端签发的内联 SVG；null = 签发中 */
  svg: string | null;
  onRefresh: () => void;
  error?: string;
  loadError?: string | null;
  refreshDisabled?: boolean;
}

export const CaptchaField = forwardRef<HTMLInputElement, CaptchaFieldProps>(
  function CaptchaField({ label, svg, onRefresh, error, loadError, refreshDisabled, id, ...props }, ref) {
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
              aria-describedby={error || loadError ? `${id}-error` : undefined}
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
              disabled={refreshDisabled}
              aria-label="换一张验证码"
            >
              换一张
            </button>
          </span>
        </div>
        {(loadError || error) && (
          <p id={`${id}-error`} className="auth-field-error" role={loadError ? "alert" : undefined}>
            {loadError || error}
          </p>
        )}
      </div>
    );
  }
);
