"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import type { NavItem } from "@/components/public/nav-items";

/** 抽屉标签导航：active 项为一条从左侧生长的强调下划线（非 pills）。 */
export function HeaderNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();

  return (
    <nav className="hidden items-center lg:flex" aria-label="站点导航">
      {items.map((item) => {
        const active =
          item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "group relative flex h-16 items-center px-2.5 text-sm transition-colors hover:text-primary xl:px-3",
              active ? "font-semibold text-foreground" : "text-muted-foreground"
            )}
          >
            {item.label}
            <span
              aria-hidden="true"
              className={cn(
                "absolute inset-x-2.5 bottom-0 h-[2px] origin-left rounded-full bg-primary transition-transform duration-300 ease-out xl:inset-x-3",
                active ? "scale-x-100" : "scale-x-0 group-hover:scale-x-100"
              )}
            />
          </Link>
        );
      })}
    </nav>
  );
}