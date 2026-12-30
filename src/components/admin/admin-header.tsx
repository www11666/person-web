"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, Search, UserRound } from "lucide-react";
import { useAdminNav } from "@/components/admin/admin-nav-context";
import { resolveActiveNav } from "@/components/admin/admin-nav";

export function AdminHeader({ userName, userAvatar, sidebarOpen, menuButton, onOpenSidebar }: {
  userName: string;
  userAvatar: string | null;
  sidebarOpen: boolean;
  menuButton: React.RefObject<HTMLButtonElement>;
  onOpenSidebar: () => void;
}) {
  const pathname = usePathname();
  const { setPaletteOpen } = useAdminNav();
  const current = resolveActiveNav(pathname);
  const optimizedAvatar = userAvatar && (/^\/(?!\/)/.test(userAvatar) || userAvatar.startsWith("https://"));
  const plainAvatar = userAvatar?.startsWith("http://") ? userAvatar : null;

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/95 px-4 backdrop-blur-md sm:px-6">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-2 sm:gap-3">
        <button ref={menuButton} type="button" aria-label="打开后台导航" aria-controls="admin-sidebar" aria-expanded={sidebarOpen}
          onClick={onOpenSidebar} className="grid size-10 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-accent lg:hidden">
          <Menu size={20} aria-hidden />
        </button>
        <p className="min-w-0 truncate text-sm font-medium">
          {current?.label ?? "后台管理"}
        </p>
        <div className="ml-auto flex shrink-0 items-center gap-2">
          <button type="button" onClick={() => setPaletteOpen(true)}
            className="inline-flex min-h-10 items-center gap-2 rounded-md border border-border bg-card px-2.5 text-xs text-muted-foreground hover:bg-accent hover:text-foreground"
            aria-label="搜索后台功能" aria-keyshortcuts="Control+K Meta+K">
            <Search size={16} aria-hidden />
            <span className="hidden sm:inline">搜索功能</span>
          </button>
          <Link href="/admin/profile" aria-label="打开个人资料" className="flex min-h-10 items-center gap-2 rounded-md px-2 text-sm hover:bg-accent">
            <span className="relative grid size-7 shrink-0 place-items-center overflow-hidden rounded-full bg-accent text-primary">
              {optimizedAvatar ? <Image src={userAvatar} alt="" fill sizes="28px" className="object-cover" /> :
                plainAvatar ? <Image unoptimized src={plainAvatar} alt="" fill sizes="28px" className="object-cover" /> :
                  <UserRound size={15} aria-hidden />}
            </span>
            <span className="hidden max-w-32 truncate sm:block">{userName}</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
