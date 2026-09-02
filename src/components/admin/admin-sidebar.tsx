"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { ExternalLink, LogOut } from "lucide-react";
import { cn } from "@/lib/utils";
import { Spotlight } from "@/components/public/spotlight";
import { useAdminNav } from "@/components/admin/admin-nav-context";
import { ADMIN_NAV, NAV_GROUPS, resolveActiveNav } from "@/components/admin/admin-nav";
import { ConsoleInsignia } from "@/components/admin/console-insignia";

/**
 * 指令台侧栏：编号分组导航（条目错峰显影入场），激活态 = 群青渐层 +
 * 生长中的左舷刻线（非色块填充），悬停聚光跟随。底部舱态 + 出口区。
 */
export function AdminSidebar({
  open,
  onClose,
  username,
}: {
  open: boolean;
  onClose: () => void;
  username: string;
}) {
  const pathname = usePathname();
  const { isAdmin } = useAdminNav();

  const visibleNav = ADMIN_NAV.filter((item) => !item.adminOnly || isAdmin);
  // 最长前缀解析激活项：/admin/system/public 只点亮「前台架构」，不再误亮「后台架构」
  const activeHref = resolveActiveNav(pathname)?.href;

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-40 bg-[rgb(4_6_11/0.7)] backdrop-blur-sm lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-border bg-card/90 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] lg:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full"
        )}
      >
        {/* 右舷光缘：一线群青自顶垂落 */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 z-10 w-px bg-gradient-to-b from-primary/55 via-primary/15 to-transparent"
        />
        {/* —— 舱牌 —— */}
        <div className="relative flex h-16 items-center gap-3 overflow-hidden border-b border-border px-5">
          <div className="console-brand-glow pointer-events-none absolute inset-0" aria-hidden="true" />
          <ConsoleInsignia size={40} />
          <span className="relative flex flex-col leading-tight">
            <span className="font-display text-[15px] font-semibold tracking-wide">
              个人网站管理后台
            </span>
            <span className="mt-0.5 font-mono text-[9px] uppercase tracking-[0.28em] text-muted-foreground/70">
              Personal Site
            </span>
          </span>
        </div>

        {/* —— 编号导航 —— */}
        <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="后台导航">
          {NAV_GROUPS.map((group) => {
            const items = visibleNav.filter((item) => item.group === group);
            if (items.length === 0) return null;
            return (
              <div key={group} className="mb-5 last:mb-0">
                <p className="mb-1.5 flex items-center gap-2 px-2 font-mono text-[10px] tracking-[0.22em] text-muted-foreground/60">
                  <span className="inline-block h-px w-2.5 bg-primary/40" aria-hidden="true" />
                  {group}
                </p>
                <div className="flex flex-col gap-px">
                  {items.map((item, itemIndex) => {
                    const active = activeHref === item.href;
                    return (
                      <Spotlight
                        key={item.href}
                        className="spot-row rounded-md"
                        style={{ "--rise-i": itemIndex } as React.CSSProperties}
                      >
                        <Link
                          href={item.href}
                          onClick={onClose}
                          aria-current={active ? "page" : undefined}
                          className={cn(
                            "ink-rise group/nav relative flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors",
                            active
                              ? "console-nav-active font-medium text-foreground"
                              : "text-muted-foreground hover:text-foreground"
                          )}
                        >
                          {/* 左舷刻线：激活时自中心生长 */}
                          <span
                            aria-hidden="true"
                            className={cn(
                              "absolute left-0 top-1/2 h-4 w-0.5 -translate-y-1/2 bg-primary transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]",
                              active ? "scale-y-100" : "scale-y-0 group-hover/nav:scale-y-50"
                            )}
                          />
                          <item.icon
                            className={cn(
                              "h-4 w-4 shrink-0 transition-colors",
                              active ? "text-primary" : "text-muted-foreground/70 group-hover/nav:text-foreground/80"
                            )}
                            aria-hidden="true"
                          />
                          <span className="flex-1 truncate">{item.label}</span>
                          <span
                            className={cn(
                              "font-mono text-[9px] tracking-widest transition-colors",
                              active
                                ? "text-primary/70"
                                : "text-muted-foreground/0 group-hover/nav:text-muted-foreground/50"
                            )}
                            aria-hidden="true"
                          >
                            {item.code}
                          </span>
                        </Link>
                      </Spotlight>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        {/* —— 舱态 + 出口 —— */}
        <div className="border-t border-border p-4">
          <Link
            href="/admin/system"
            aria-label="查看后台架构与系统资源"
            title="查看后台架构与系统资源"
            className="group mb-3 flex items-center gap-2 rounded-md border border-border bg-muted/50 px-3 py-2 transition-colors hover:border-primary/40 hover:bg-accent"
          >
            <span
              className="h-1.5 w-1.5 animate-[pulse-dot_2.4s_ease-in-out_infinite] bg-emerald-400"
              aria-hidden="true"
            />
            <span className="text-xs text-muted-foreground transition-colors group-hover:text-foreground">
              系统运行中
            </span>
            <span className="ml-auto font-mono text-[9px] tracking-[0.2em] text-muted-foreground/60 transition-colors group-hover:text-primary/80">
              NOMINAL
            </span>
          </Link>
          <div className="flex flex-col gap-px">
            <Link
              href={`/u/${username}`}
              target="_blank"
              className="flex items-center gap-3 rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
            >
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
              查看前台
            </Link>
            <button
              type="button"
              onClick={() => signOut({ callbackUrl: "/login" })}
              className="flex items-center gap-3 rounded-md px-3 py-2 text-left text-sm text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              退出登录
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
