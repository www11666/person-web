import type { ReactNode } from "react";
import { fnv1a } from "@/lib/seed";
import { SeedProvider } from "@/components/brand/seed-context";
import { SiteSkin } from "@/components/brand/site-skin";
import { LivingSeal } from "@/components/brand/living-seal";

/**
 * 登录 / 注册共用的认证页外壳：编辑式单列排版，品牌区用活印章。
 * 自带种子作用域（登录/注册不在 /u 布局下），印章与强调色与前台同源。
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
  tagline,
  form,
  footer,
}: AuthShellProps) {
  return (
    <SeedProvider baseSeed={fnv1a(`auth:${siteTitle}`)}>
      <SiteSkin>
        <main className="relative flex min-h-dvh items-center justify-center px-4 py-12">
          <div className="w-full max-w-md animate-[fade-up_0.5s_var(--ease-out)_both]">
            <div className="mb-8 flex items-center gap-3 border-b border-border pb-6">
              <LivingSeal name={siteTitle} size={40} />
              <span className="text-lg font-bold tracking-tight">{siteTitle}</span>
            </div>

            <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {description}
              {tagline && <span className="mt-1 block">{tagline}</span>}
            </p>

            <div className="mt-6">{form}</div>

            <div className="mt-8 border-t border-border pt-6">{footer}</div>
          </div>
        </main>
      </SiteSkin>
    </SeedProvider>
  );
}