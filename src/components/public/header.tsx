import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { parseSocialLinks } from "@/lib/utils";
import type { SiteUser } from "@/lib/site";
import { LayoutDashboard, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { HeaderNav } from "@/components/public/header-nav";
import { MobileNav } from "@/components/public/mobile-nav";
import { LogoutButton } from "@/components/public/logout-button";
import { SearchBar } from "@/components/public/search-bar";
import { ThemeToggle } from "@/components/public/theme-toggle";

const NAV_ITEMS = [
  { label: "首页", href: "/" },
  { label: "归档", href: "/archive" },
  { label: "杂谈", href: "/essay" },
  { label: "项目", href: "/project" },
  { label: "说说", href: "/note" },
  { label: "友链", href: "/friend" },
  { label: "标签", href: "/tag" },
  { label: "关于", href: "/about" },
];

export async function Header({ user }: { user: SiteUser }) {
  const session = await getServerSession(authOptions);
  const isLoggedIn = Boolean(session);
  const siteTitle = user.name;
  const basePath = `/u/${user.username}`;
  const items = NAV_ITEMS.map((item) => ({
    ...item,
    href: `${basePath}${item.href === "/" ? "" : item.href}`,
  }));

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
        <Link href={basePath} className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary font-mono text-sm font-bold text-primary-foreground">
            {siteTitle.charAt(0)}
          </span>
          <span className="font-mono text-lg font-bold tracking-tight">{siteTitle}</span>
        </Link>

        <HeaderNav items={items} />

        <div className="flex items-center gap-0.5">
          {isLoggedIn && (
            <Link href="/admin/dashboard" className="hidden sm:inline-flex">
              <Button variant="ghost" size="sm" aria-label="后台管理">
                <LayoutDashboard className="h-4 w-4" />
                后台管理
              </Button>
            </Link>
          )}
          {isLoggedIn ? (
            <LogoutButton className="hidden sm:inline-flex" />
          ) : (
            <Link href="/login" className="hidden sm:inline-flex">
              <Button variant="ghost" size="sm" aria-label="登录">
                <LogIn className="h-4 w-4" />
                登录
              </Button>
            </Link>
          )}
          <SearchBar username={user.username} />
          <ThemeToggle />
          <MobileNav items={items} isLoggedIn={isLoggedIn} isAdmin={isLoggedIn} />
        </div>
      </div>
    </header>
  );
}
