"use client";

import { useState, forwardRef, type InputHTMLAttributes } from "react";
import { Eye, EyeOff } from "lucide-react";

/**
 * 认证扉页的编辑式字段：mono 小签 + 一道下划线，聚焦时压入一笔强调色墨线。
 * 密码类字段（reveal）自带可见切换钮；错误签排在字段下方。
 */
interface AuthFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  /** 密码类字段：显示可见切换钮 */
  reveal?: boolean;
}

export const AuthField = forwardRef<HTMLInputElement, AuthFieldProps>(
  function AuthField({ label, error, reveal, id, type, onBlur, ...props }, ref) {
    const [shown, setShown] = useState(false);
    const [capsOn, setCapsOn] = useState(false);
    const actualType = reveal ? (shown ? "text" : "password") : type;

    // 大写锁定检测（密码类字段专用）：输入时同步指示灯状态
    function syncCaps(e: React.KeyboardEvent<HTMLInputElement>) {
      if (reveal) setCapsOn(e.getModifierState("CapsLock"));
    }

    // 失焦复位指示灯；register() 展开进 props 的 onBlur（react-hook-form）必须透传，不可覆盖
    function handleBlur(e: React.FocusEvent<HTMLInputElement>) {
      if (reveal) setCapsOn(false);
      onBlur?.(e);
    }

    return (
      <div className="auth-field">
        <label htmlFor={id} className="auth-field-label">
          {label}
        </label>
        <div className="auth-field-box">
          <input
            ref={ref}
            id={id}
            type={actualType}
            className="auth-field-input"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${id}-error` : undefined}
            onKeyDown={syncCaps}
            onKeyUp={syncCaps}
            onBlur={handleBlur}
            {...props}
          />
          {reveal && (
            <button
              type="button"
              className="auth-field-eye"
              onClick={() => setShown((v) => !v)}
              aria-label={shown ? "隐藏密码" : "显示密码"}
              aria-pressed={shown}
            >
              {shown ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          )}
          <span className="auth-field-line" aria-hidden="true" />
        </div>
        {capsOn && !error && (
          <p className="auth-field-caps" aria-live="polite">
            ⇪ 大写锁定已开启
          </p>
        )}
        {error && (
          <p id={`${id}-error`} className="auth-field-error">
            {error}
          </p>
        )}
      </div>
    );
  }
);
