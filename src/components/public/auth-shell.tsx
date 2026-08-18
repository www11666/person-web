import type { ReactNode } from "react";

/**
 * 登录 / 注册共用的认证页外壳：
 * 环境背景（品牌色光晕 + 点阵纹理）+ 品牌区 + 表单区
 */
interface AuthShellProps {
  siteTitle: string;
  title: string;
  description: string;
  tagline?: string;
  form: ReactNode;
  footer: ReactNode;
}

export function AuthShell({
  siteTitle,
  title,
  description,
  tagline = "欢迎回来，登录后继续浏览与记录。",
  form,
  footer,
}: AuthShellProps) {
  const initial = siteTitle.charAt(0);

  return (
    <main className="relative flex min-h-dvh items-center justify-center px-4 py-12">
      {/* 环境背景：品牌色光晕 + 微点阵纹理 */}
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-24 left-1/2 h-80 w-[42rem] -translate-x-1/2 rounded-full bg-primary/10 blur-3xl" />
        <div className="absolute bottom-[-6rem] right-[-4rem] h-72 w-72 rounded-full bg-accent/30 blur-3xl" />
        <div className="absolute inset-0 bg-[radial-gradient(circle,rgb(var(--border)/0.55)_1px,transparent_1px)] [background-size:26px_26px] [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_78%)]" />
      </div>

      {/* 认证卡片 */}
      <div className="relative w-full max-w-3xl animate-[fade-up_0.5s_ease-out_both] overflow-hidden rounded-2xl border border-border/70 bg-card shadow-2xl shadow-primary/5">
        <div className="grid sm:grid-cols-[1.05fr_1fr]">
          {/* 品牌区（桌面端展示） */}
          <div className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-primary/10 via-primary/5 to-transparent p-10 sm:flex">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary font-mono text-base font-bold text-primary-foreground">
                {initial}
              </span>
              <span className="font-mono text-lg font-bold tracking-tight">{siteTitle}</span>
            </div>
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-muted-foreground">
                Private Space
              </p>
              <p className="mt-3 max-w-[24ch] text-base leading-relaxed text-balance text-foreground/90">
                {tagline}
              </p>
              <p className="mt-6 font-mono text-xs tracking-wide text-muted-foreground/70">
                仅限授权访问 · AUTH REQUIRED
              </p>
            </div>
          </div>

          {/* 表单区 */}
          <div className="p-8 sm:p-10">
            {/* 移动端品牌 */}
            <div className="mb-8 flex items-center gap-2.5 sm:hidden">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary font-mono text-base font-bold text-primary-foreground">
                {initial}
              </span>
              <span className="font-mono text-lg font-bold tracking-tight">{siteTitle}</span>
            </div>

            <div className="mb-8">
              <h1 className="font-mono text-3xl font-semibold tracking-tighter">{title}</h1>
              <p className="mt-2 text-sm leading-relaxed text-balance text-muted-foreground">
                {description}
              </p>
            </div>

            {form}

            <div className="mt-8">{footer}</div>
          </div>
        </div>
      </div>
    </main>
  );
}
