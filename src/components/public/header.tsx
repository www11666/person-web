import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import type { SiteUser } from "@/lib/site";
import { LayoutDashboard, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GooeyNav } from "@/components/public/gooey-nav";
import { LogoutButton } from "@/components/public/logout-button";
import { SearchBar } from "@/components/public/search-bar";
import { ThemeToggle } from "@/components/public/theme-toggle";
import { WallpaperToggle } from "@/components/public/wallpaper-toggle";

const NAV_ITEMS = [
  { label: "首页", href: "/" },
  { label: "归档", href: "/archive" },
  { label: "杂谈", href: "/essay" },
  { label: "项目", href: "/project" },
  { label: "曲水", href: "/music" },
  { label: "说说", href: "/note" },
  { label: "友链", href: "/friend" },
  { label: "标签", href: "/tag" },
  { label: "关于", href: "/about" },
];

export async function Header({ user, hasWallpaper }: { user: SiteUser; hasWallpaper: boolean }) {
  const session = await getServerSession(authOptions);
  const isLoggedIn = Boolean(session);
  const basePath = `/u/${user.username}`;
  const items = NAV_ITEMS.map((item) => ({
    ...item,
    href: `${basePath}${item.href === "/" ? "" : item.href}`,
  }));

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
        {/* GooeyNav — 桌面端居中，移动端可滚动 */}
        <div className="hidden min-w-0 flex-1 justify-center overflow-x-auto scrollbar-none lg:flex">
          <GooeyNav items={items} />
        </div>

        <div className="flex items-center gap-0.5">
          {session?.user.role === "USER" && (
            <Link href="/admin/dashboard" className="hidden md:inline-flex">
              <Button variant="ghost" size="sm" aria-label="我的工作台">
                <LayoutDashboard className="h-4 w-4" />
                我的工作台
              </Button>
            </Link>
          )}
          {isLoggedIn ? (
            <LogoutButton className="hidden md:inline-flex" />
          ) : (
            <Link href="/login" className="hidden md:inline-flex">
              <Button variant="ghost" size="sm" aria-label="登录">
                <LogIn className="h-4 w-4" />
                登录
              </Button>
            </Link>
          )}
          <SearchBar username={user.username} />
          {/* 没有启用壁纸的站点不显示开关（点了也没有可见效果） */}
          {hasWallpaper && <WallpaperToggle />}
          <ThemeToggle />
        </div>
      </div>

      {/* 移动端 GooeyNav — 头部下方独立行 */}
      <div className="border-t border-border lg:hidden">
        <div className="mx-auto max-w-5xl overflow-x-auto px-4 py-2 scrollbar-none">
          <GooeyNav items={items} className="mx-auto w-max" />
        </div>
      </div>
    </header>
  );
}
