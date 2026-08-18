import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { LayoutDashboard, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { HeaderNav } from "@/components/public/header-nav";
import { MobileNav } from "@/components/public/mobile-nav";
import { LogoutButton } from "@/components/public/logout-button";
import { SearchBar } from "@/components/public/search-bar";
import { ThemeToggle } from "@/components/public/theme-toggle";
import { NAV_ITEMS } from "@/components/public/nav-items";

export async function Header() {
  const setting = await prisma.siteSetting.findUnique({ where: { id: "singleton" } });
  const session = await getServerSession(authOptions);
  const isLoggedIn = Boolean(session);
  // 后台入口仅对管理员可见，普通注册用户不显示
  const isAdmin = session?.user.role === "ADMIN";
  const siteTitle = setting?.siteTitle ?? "我的博客";

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary font-mono text-sm font-bold text-primary-foreground">
            {siteTitle.charAt(0)}
          </span>
          <span className="font-mono text-lg font-bold tracking-tight">{siteTitle}</span>
        </Link>

        <HeaderNav items={NAV_ITEMS} />

        <div className="flex items-center gap-0.5">
          {isAdmin && (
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
          <SearchBar />
          <ThemeToggle />
          <MobileNav items={NAV_ITEMS} isLoggedIn={isLoggedIn} isAdmin={isAdmin} />
        </div>
      </div>
    </header>
  );
}
