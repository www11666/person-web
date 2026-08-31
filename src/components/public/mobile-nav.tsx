"use client";

import { useState } from "react";
import Link from "next/link";
import { signOut } from "next-auth/react";
import { Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LivingSeal } from "@/components/brand/living-seal";
import { cn } from "@/lib/utils";
import type { NavItem } from "@/components/public/nav-items";

export function MobileNav({
  items,
  siteName = "",
  isLoggedIn,
  isAdmin,
}: {
  items: NavItem[];
  siteName?: string;
  isLoggedIn?: boolean;
  isAdmin?: boolean;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="lg:hidden">
      <Button
        variant="ghost"
        size="icon"
        aria-label="打开菜单"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <Menu className="h-5 w-5" />
      </Button>

      {open && (
        <div className="fixed inset-0 z-50 flex flex-col bg-background/98 backdrop-blur animate-fade-up">
          <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between px-4">
            <div className="flex items-center gap-2.5 animate-slide-in-left stagger-1">
              {siteName && <LivingSeal name={siteName} size={34} />}
              <span className="text-base font-bold tracking-tight">{siteName}</span>
            </div>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon"
                aria-label="关闭菜单"
                onClick={() => setOpen(false)}
              >
                <X className="h-5 w-5" />
              </Button>
            </div>
          </div>

          <nav className="mx-auto w-full max-w-5xl flex-1 overflow-y-auto px-4 pb-8" aria-label="站点导航">
            <ul className="divide-y divide-border border-y border-border">
              {items.map((item, i) => (
                <li key={item.href} className={cn("animate-slide-in-right", `stagger-${Math.min(i + 1, 5)}`)}>
                  <Link
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className="group flex items-center justify-between py-3.5 text-base transition-colors hover:text-primary"
                  >
                    {item.label}
                    <span
                      aria-hidden="true"
                      className="h-[2px] w-6 origin-left scale-x-0 rounded-full bg-primary transition-transform duration-300 ease-out group-hover:scale-x-100"
                    />
                  </Link>
                </li>
              ))}
            </ul>

            {(isLoggedIn !== undefined || isAdmin) && (
              <div className="mt-4 flex flex-col gap-1">
                {isAdmin && (
                  <Link
                    href="/admin/dashboard"
                    onClick={() => setOpen(false)}
                    className={cn(
                      "rounded-md px-3 py-3 text-base transition-colors hover:bg-accent hover:text-accent-foreground"
                    )}
                  >
                    后台管理
                  </Link>
                )}
                {isLoggedIn ? (
                  <button
                    onClick={() => {
                      setOpen(false);
                      signOut({ callbackUrl: "/login" });
                    }}
                    className="rounded-md px-3 py-3 text-left text-base transition-colors hover:bg-accent hover:text-accent-foreground"
                  >
                    退出登录
                  </button>
                ) : (
                  <Link
                    href="/login"
                    onClick={() => setOpen(false)}
                    className="rounded-md px-3 py-3 text-base text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
                  >
                    登录
                  </Link>
                )}
              </div>
            )}
          </nav>
        </div>
      )}
    </div>
  );
}
