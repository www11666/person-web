"use client";

import { useRef, useState } from "react";
import { AdminSidebar } from "@/components/admin/admin-sidebar";
import { AdminHeader } from "@/components/admin/admin-header";
import { CommandPalette } from "@/components/admin/command-palette";
import { AdminNavProvider } from "@/components/admin/admin-nav-context";
import styles from "./admin-shell.module.css";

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
  const menuButton = useRef<HTMLButtonElement>(null);

  return (
    <AdminNavProvider isAdmin={isAdmin} username={username}>
      <div className={`${styles.workspace} hud-console dark min-h-[100dvh] bg-background text-foreground`}>
        <a href="#admin-content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-2 focus:z-[60] focus:rounded-md focus:bg-card focus:px-4 focus:py-2">跳到主要内容</a>
        <AdminSidebar
          open={sidebarOpen}
          onClose={() => {
            if (sidebarOpen) menuButton.current?.focus();
            setSidebarOpen(false);
          }}
          username={username}
        />
        <div className="relative z-10 flex min-h-[100dvh] flex-col lg:pl-64">
          <AdminHeader
            userName={userName}
            userAvatar={userAvatar}
            sidebarOpen={sidebarOpen}
            menuButton={menuButton}
            onOpenSidebar={() => setSidebarOpen(true)}
          />
          <main id="admin-content" tabIndex={-1} className="mx-auto w-full max-w-[86rem] flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
        </div>

        <CommandPalette />
      </div>
    </AdminNavProvider>
  );
}
