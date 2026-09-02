"use client";

import { createContext, useContext, useState } from "react";

/**
 * 指令台导航上下文：.isAdmin 决定导航裁剪，.username 供「查看前台」直达个人主页；
 * 命令面板开关放这里，侧栏 / 页头 ⌘K 按钮 / 全局快捷键三处共用同一状态。
 */
const AdminNavContext = createContext<{
  isAdmin: boolean;
  username: string;
  paletteOpen: boolean;
  setPaletteOpen: (open: boolean) => void;
}>({ isAdmin: false, username: "", paletteOpen: false, setPaletteOpen: () => {} });

export function AdminNavProvider({
  isAdmin,
  username,
  children,
}: {
  isAdmin: boolean;
  username: string;
  children: React.ReactNode;
}) {
  const [paletteOpen, setPaletteOpen] = useState(false);
  return (
    <AdminNavContext.Provider value={{ isAdmin, username, paletteOpen, setPaletteOpen }}>
      {children}
    </AdminNavContext.Provider>
  );
}

export function useAdminNav() {
  return useContext(AdminNavContext);
}
