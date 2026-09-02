"use client";

import { useState } from "react";
import { AdminSidebar } from "@/components/admin/admin-sidebar";
import { AdminHeader } from "@/components/admin/admin-header";
import { CommandPalette } from "@/components/admin/command-palette";
import { AdminNavProvider } from "@/components/admin/admin-nav-context";

/**
 * 群青指令台壳层：固定深墨蓝舱体（.hud-console 覆写 token，.dark 令
 * 后台内部 dark: 变体生效，与前台的纸墨双态解耦）。环境层三明治：
 * 坐标网格 → 群青天光渐晕 → 入舱扫描 → 颗粒，内容 relative z-10 压顶。
 */
export function AdminShell({
  userName,
  isAdmin,
  username,
  userAvatar,
  children,
}: {
  userName: string;
  isAdmin: boolean;
  username: string;
  userAvatar: string | null;
  children: React.ReactNode;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <AdminNavProvider isAdmin={isAdmin} username={username}>
      <div className="hud-console dark min-h-screen bg-background text-foreground">
        {/* 环境层 */}
        <div className="console-grid" aria-hidden="true" />
        <div className="console-vignette" aria-hidden="true" />
        <div className="console-scan" aria-hidden="true" />
        <div className="grain-overlay" aria-hidden="true" />

        <AdminSidebar
          open={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          username={username}
        />
        <div className="relative z-10 flex min-h-screen flex-col lg:pl-64">
          <AdminHeader
            userName={userName}
            userAvatar={userAvatar}
            onOpenSidebar={() => setSidebarOpen(true)}
          />
          <main className="flex-1 p-4 sm:p-6 lg:p-8 animate-fade-up">{children}</main>
        </div>

        <CommandPalette />
      </div>
    </AdminNavProvider>
  );
}
