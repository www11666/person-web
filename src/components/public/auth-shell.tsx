import type { ReactNode } from "react";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { fnv1a } from "@/lib/seed";
import { SeedProvider } from "@/components/brand/seed-context";
import { SiteSkin } from "@/components/brand/site-skin";
import { InkWallpaper } from "@/components/brand/ink-wallpaper";
import { AuthWatermark } from "@/components/public/auth-watermark";

/**
 * 登录 / 注册共用的认证扉页：图1式双栏卡片。
 * 左碑栏（主蓝底 + 宋体站名 + 描边胶囊切换钮）+ 右表单卷（抽屉标签、
 * 下划线字段、墨按钮、安全说明与卡片内页脚）。
 * 纸面 + 墨纹壁纸 + 淡印水印铺底；窄屏收起碑栏退回单栏。
 * 自带种子作用域（认证页不在 /u 布局下），印章与强调色与前台同源。
 */
interface AuthShellProps {
  siteTitle: string;
  title: string;
  description: string;
  tagline?: string;
  /** 卡片右上角的抽屉标签文案，如「身份核验 · SIGN IN」 */
  tab: string;
  /** 左碑栏顶部的等宽英文微标，如「WELCOME BACK」 */
  brandKicker?: string;
  /** 左碑栏的竖排小句，如「旧笺未远 · 灯下重逢」 */
  brandVerse?: string;
  form: ReactNode;
  /** 按钮下方的安全说明 */
  assurance: string;
  /** 卡片页脚的登录/注册切换 */
  switchTo: { pre: string; href: string; label: string };
}

export function AuthShell({
  siteTitle,
  title,
  description,
  tagline,
  tab,
  brandKicker,
  brandVerse,
  form,
  assurance,
  switchTo,
}: AuthShellProps) {
  const year = new Date().getFullYear();

  return (
    <SeedProvider baseSeed={fnv1a(`auth:${siteTitle}`)}>
      <SiteSkin>
        <div className="auth-page">
          <InkWallpaper />
          <AuthWatermark name={siteTitle} />
          <div className="grain-overlay" aria-hidden="true" />

          {/* 全站登录墙下匿名访客只能到 /login、/register，不再设「返回首页」外链（必被弹回本页） */}
          <div className="relative z-10 w-full max-w-[26rem] md:max-w-[40rem]">
            <div className="auth-card animate-fade-up">
              {/* 左碑栏：主蓝底 + 内衬细框 + 竖排小句 + 巨字水印 + 切换胶囊（窄屏整栏收起） */}
              <aside className="auth-brand">
                <span className="auth-brand-glyph" aria-hidden="true">
                  {siteTitle.charAt(0)}
                </span>
                {brandVerse && (
                  <span className="auth-brand-verse" aria-hidden="true">
                    {brandVerse}
                  </span>
                )}
                <div className="auth-brand-stack">
                  <p className="auth-brand-kicker">{brandKicker ?? "WELCOME"}</p>
                  <p className="auth-brand-title">{siteTitle}</p>
                  <span className="auth-brand-rule" aria-hidden="true" />
                  <Link href={switchTo.href} className="auth-brand-btn group">
                    {switchTo.label}
                    <span
                      aria-hidden="true"
                      className="transition-transform duration-300 group-hover:translate-x-0.5"
                    >
                      →
                    </span>
                  </Link>
                </div>
              </aside>

              {/* 右表单卷：原有内容原样收拢，收窄出呼吸感 */}
              <div className="auth-body">
                <div className="mx-auto w-full max-w-[21rem]">
                  {/* 抽屉标签 */}
                  <div className="flex justify-end">
                    <span className="auth-tab">
                      <span className="auth-tab-dot" aria-hidden="true" />
                      {tab}
                    </span>
                  </div>

                  <h1 className="mt-8 font-display text-3xl font-bold tracking-tight animate-fade-up auth-d1">
                    {title}
                  </h1>
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground animate-fade-up auth-d2">
                    {description}
                    {tagline && <span className="mt-1 block">{tagline}</span>}
                  </p>

                  <div className="mt-8">{form}</div>

                  <p className="auth-assurance mt-7 animate-fade-up auth-d6">
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    {assurance}
                  </p>

                  {/* 卡片内页脚：登录/注册切换 + 状态灯 */}
                  <div className="mt-7 flex items-center justify-between gap-4 border-t border-border pt-5 animate-fade-up auth-d7">
                    <p className="font-mono text-xs tracking-wide text-muted-foreground">
                      {switchTo.pre}
                      <Link
                        href={switchTo.href}
                        className="ml-1 font-medium text-primary transition-colors hover:underline"
                      >
                        {switchTo.label}
                      </Link>
                    </p>
                    <span className="inline-flex items-center gap-2 font-mono text-[11px] tracking-[0.18em] text-muted-foreground">
                      <span className="auth-status-dot" aria-hidden="true" />
                      服务正常
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <p className="auth-copyright animate-fade-up auth-d7">
              © {year} {siteTitle}
            </p>
          </div>
        </div>
      </SiteSkin>
    </SeedProvider>
  );
}
