"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Menu, Search, UserRound } from "lucide-react";
import { useAdminNav } from "@/components/admin/admin-nav-context";
import { resolveActiveNav } from "@/components/admin/admin-nav";

/**
 * 实时时钟：指令台的「活」感来自它在走。挂载后每秒对表，
 * 首帧渲染占位串避免服务端/客户端水合不一致。
 */
function ConsoleClock() {
  const [now, setNow] = useState("----.--.-- --:--:--");

  useEffect(() => {
    function tick() {
      const d = new Date();
      const pad = (n: number) => String(n).padStart(2, "0");
      setNow(
        `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())} ` +
          `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
      );
    }
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <span className="console-clock hidden font-mono text-xs tracking-wider text-muted-foreground md:block">
      {now}
    </span>
  );
}

/**
 * 指令台页头：左 = 舱段面包屑（CONSOLE / 模块 · 编号），
 * 右 = 实时时钟 + ⌘K 检索口 + 方形操作员牌。
 */
export function AdminHeader({
  userName,
  userAvatar,
  onOpenSidebar,
}: {
  userName: string;
  userAvatar: string | null;
  onOpenSidebar: () => void;
}) {
  const pathname = usePathname();
  const { setPaletteOpen } = useAdminNav();
  const current = resolveActiveNav(pathname);
  // next/image 只放行本地路径与 https 外链（remotePatterns 限制）；其余地址（如 http://）
  // 交给原生 <img> 降级渲染，否则渲染期抛错会崩掉整个管理台壳层
  const nextImageAvatar =
    userAvatar && (userAvatar.startsWith("/") || userAvatar.startsWith("https://"))
      ? userAvatar
      : null;
  const plainAvatar =
    userAvatar && !nextImageAvatar && userAvatar.startsWith("http://") ? userAvatar : null;

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-[rgb(7_10_17/0.82)] px-4 backdrop-blur-md sm:px-6">
      <div className="flex h-16 items-center gap-3">
        <button
          type="button"
          aria-label="打开菜单"
          onClick={onOpenSidebar}
          className="flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>

        {/* 舱段面包屑 */}
        <div className="flex min-w-0 items-baseline gap-2.5 font-mono text-xs tracking-[0.18em]">
          <span className="hidden text-muted-foreground/50 sm:inline">CONSOLE</span>
          <span className="hidden text-muted-foreground/30 sm:inline" aria-hidden="true">
            /
          </span>
          <span className="truncate text-foreground/90">{current?.label ?? "…"}</span>
          {current && <span className="hidden text-primary/60 md:inline">{current.code}</span>}
        </div>

        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          <ConsoleClock />

          {/* ⌘K 检索口 */}
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="flex h-8 items-center gap-2 rounded-md border border-border bg-card/60 px-2.5 text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
            aria-label="打开命令面板（Ctrl+K）"
          >
            <Search className="h-3.5 w-3.5" aria-hidden="true" />
            <kbd className="hidden font-mono text-[10px] tracking-widest sm:block">⌘K</kbd>
          </button>

          {/* 操作员牌：头像取自个人资料，未设置时回退占位标 */}
          <div className="flex items-center gap-2.5 border border-border bg-card/60 py-1.5 pl-2 pr-3">
            <span className="relative flex h-6 w-6 items-center justify-center overflow-hidden bg-primary/15 text-primary">
              {nextImageAvatar ? (
                <Image src={nextImageAvatar} alt="" fill sizes="24px" className="object-cover" />
              ) : plainAvatar ? (
                <img src={plainAvatar} alt="" className="h-full w-full object-cover" />
              ) : (
                <UserRound className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </span>
            <span className="hidden font-mono text-xs tracking-wider text-foreground/90 sm:block">
              {userName}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}
