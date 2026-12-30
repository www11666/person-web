"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { ArrowRight, ExternalLink, LogOut, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAdminNav } from "@/components/admin/admin-nav-context";
import { ADMIN_NAV, NAV_GROUPS, resolveActiveNav } from "@/components/admin/admin-nav";
import { ConsoleInsignia } from "@/components/admin/console-insignia";

export function AdminSidebar({ open, onClose, username }: {
  open: boolean;
  onClose: () => void;
  username: string;
}) {
  const pathname = usePathname();
  const { isAdmin } = useAdminNav();
  const closeButton = useRef<HTMLButtonElement>(null);
  const visibleNav = ADMIN_NAV.filter(item => !item.adminOnly || isAdmin);
  const activeHref = resolveActiveNav(pathname)?.href;

  useEffect(() => {
    if (open) closeButton.current?.focus();
  }, [open]);

  return (
    <>
      {open && <div className="fixed inset-0 z-40 bg-black/55 lg:hidden" onClick={onClose} aria-hidden />}
      <aside
        id="admin-sidebar"
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-64 max-w-[calc(100vw-2rem)] flex-col border-r border-border bg-card motion-safe:transition-transform lg:visible lg:translate-x-0",
          open ? "visible translate-x-0" : "invisible -translate-x-full"
        )}
        onKeyDown={event => {
          if (open && event.key === "Escape") {
            event.stopPropagation();
            onClose();
          }
        }}
      >
        <div className="flex h-16 shrink-0 items-center gap-2 border-b border-border px-4">
          <Link href="/admin/dashboard" onClick={onClose} aria-label="站点管理，返回工作台"
            className="group flex min-h-11 min-w-0 flex-1 items-center gap-2.5 rounded-lg px-1.5 motion-safe:transition-colors hover:bg-accent/55 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
            <ConsoleInsignia />
            <span className="truncate text-[15px] font-semibold leading-tight">站点管理</span>
            <ArrowRight size={15} aria-hidden
              className="ml-auto hidden shrink-0 text-muted-foreground group-hover:text-primary group-focus-visible:text-primary motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5 lg:block" />
          </Link>
          <button ref={closeButton} type="button" onClick={onClose} aria-label="关闭后台导航"
            className="ml-auto grid size-10 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-accent lg:hidden">
            <X size={18} aria-hidden />
          </button>
        </div>
        <nav className="flex-1 overflow-y-auto px-3 py-3" aria-label="后台导航">
          {NAV_GROUPS.map(group => {
            const items = visibleNav.filter(item => item.group === group);
            if (!items.length) return null;
            return (
              <div key={group} className="mb-4 last:mb-0">
                <p className="px-3 py-1.5 text-xs font-medium text-muted-foreground">{group}</p>
                {items.map(item => {
                  const active = item.href === activeHref;
                  return (
                    <Link key={item.href} href={item.href} onClick={onClose}
                      aria-current={active ? "page" : undefined}
                      className={cn("flex min-h-10 items-center gap-3 rounded-md px-3 text-sm transition-colors",
                        active ? "bg-accent font-semibold text-primary" : "text-muted-foreground hover:bg-accent/60 hover:text-foreground")}>
                      <item.icon size={16} className="shrink-0" aria-hidden />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            );
          })}
        </nav>
        <div className="flex flex-wrap gap-1 border-t border-border p-3 text-sm text-muted-foreground">
          <Link href={"/u/" + username} target="_blank" rel="noreferrer" className="flex min-h-10 items-center gap-2 rounded-md px-2 hover:bg-accent hover:text-foreground">
            <ExternalLink size={15} aria-hidden /> 查看前台
          </Link>
          <button type="button" onClick={() => signOut({ callbackUrl: "/login" })}
            className="flex min-h-10 items-center gap-2 rounded-md px-2 hover:bg-destructive/10 hover:text-destructive">
            <LogOut size={15} aria-hidden /> 退出
          </button>
        </div>
      </aside>
    </>
  );
}
