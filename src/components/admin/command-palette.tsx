"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import { CornerDownLeft, ExternalLink, LogOut, PenLine, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAdminNav } from "@/components/admin/admin-nav-context";
import { ADMIN_NAV } from "@/components/admin/admin-nav";

type Command = {
  key: string;
  label: string;
  hint: string;
  keywords: string;
  icon: React.ComponentType<{ className?: string }>;
  run: (router: ReturnType<typeof useRouter>) => void;
};

/**
 * ⌘K 命令面板 — 指令台核心交互：模块跳转 + 常用动作，
 * ↑↓ 选择 / Enter 执行 / Esc 退出，输入按中文标签与英文别名过滤。
 */
export function CommandPalette() {
  const { isAdmin, username, paletteOpen, setPaletteOpen } = useAdminNav();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const commands = useMemo<Command[]>(() => {
    const navCommands: Command[] = ADMIN_NAV.filter(
      (item) => !item.adminOnly || isAdmin
    ).map((item) => ({
      key: item.href,
      label: item.label,
      hint: item.code,
      keywords: `${item.en} ${item.href}`,
      icon: item.icon,
      run: (r) => r.push(item.href),
    }));
    const actions: Command[] = [
      {
        key: "action:new-post",
        label: "新建文章",
        hint: "ACT",
        keywords: "new post 写作 /admin/posts/new",
        icon: PenLine,
        run: (r) => r.push("/admin/posts/new"),
      },
    ];
    // 前台主页路由是 /u/{username}；session 异常缺 username 时不下发必 404 的指令
    if (username) {
      actions.push({
        key: "action:view-site",
        label: "查看前台",
        hint: "ACT",
        keywords: "view site front /u",
        icon: ExternalLink,
        run: () => window.open(`/u/${username}`, "_blank"),
      });
    }
    actions.push({
      key: "action:sign-out",
      label: "退出登录",
      hint: "ACT",
      keywords: "sign out logout",
      icon: LogOut,
      run: () => signOut({ callbackUrl: "/login" }),
    });
    return [...navCommands, ...actions];
  }, [isAdmin, username]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter(
      (c) => c.label.toLowerCase().includes(q) || c.keywords.toLowerCase().includes(q)
    );
  }, [commands, query]);

  // 全局快捷键：Ctrl/⌘ + K 开关
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen(!paletteOpen);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [paletteOpen, setPaletteOpen]);

  // 打开时复位并聚焦；路由变化自动收起
  useEffect(() => {
    if (paletteOpen) {
      const trigger = document.activeElement;
      setQuery("");
      setActive(0);
      // 等面板挂载后再聚焦，避免与快捷键的 preventDefault 竞争
      const t = setTimeout(() => inputRef.current?.focus(), 0);
      return () => {
        clearTimeout(t);
        if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus();
      };
    }
  }, [paletteOpen]);

  useEffect(() => setActive(0), [query]);

  function runCommand(command: Command | undefined) {
    if (!command) return;
    setPaletteOpen(false);
    command.run(router);
  }

  function onInputKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.nativeEvent.isComposing) return;
    if (e.key === "Tab") {
      e.preventDefault();
      inputRef.current?.focus();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => Math.max(0, Math.min(i + 1, filtered.length - 1)));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      runCommand(filtered[active]);
    } else if (e.key === "Escape") {
      setPaletteOpen(false);
    }
  }

  // 选中项滚进可视区
  useEffect(() => {
    listRef.current
      ?.querySelector(`[data-index="${active}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [active]);

  if (!paletteOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-start justify-center px-4 pt-[14vh]"
      role="dialog"
      aria-modal="true"
      aria-label="命令面板"
    >
      {/* 背幕 */}
      <button
        type="button"
        aria-label="关闭命令面板"
        onClick={() => setPaletteOpen(false)}
        className="absolute inset-0 cursor-default bg-[rgb(4_6_11/0.72)] backdrop-blur-[3px]"
        tabIndex={-1}
      />

      <div className="console-palette-panel console-palette-rise relative w-full max-w-xl overflow-hidden rounded-lg border border-border bg-card">
        {/* 顶部检索行 */}
        <div className="flex items-center gap-3 border-b border-border px-4">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onInputKeyDown}
            placeholder="输入指令或模块名…"
            aria-label="检索指令"
            role="combobox" aria-controls="admin-command-list" aria-expanded="true"
            aria-activedescendant={filtered[active] ? "admin-command-" + active : undefined}
            className="h-12 w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground/60"
          />
          <kbd className="hidden shrink-0 rounded-sm border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] tracking-widest text-muted-foreground sm:block">
            ESC
          </kbd>
        </div>

        {/* 指令列表 */}
        <div id="admin-command-list" ref={listRef} className="max-h-[46vh] overflow-y-auto p-2" role="listbox" aria-label="指令列表">
          {filtered.length === 0 ? (
            <p className="px-3 py-8 text-center font-mono text-xs tracking-widest text-muted-foreground">
              无匹配指令
            </p>
          ) : (
            filtered.map((command, index) => (
              <div id={"admin-command-" + index} key={command.key} data-index={index} role="option" aria-selected={index === active}>
                <button
                  type="button"
                  tabIndex={-1}
                  onMouseEnter={() => setActive(index)}
                  onClick={() => runCommand(command)}
                  className={cn(
                    "group flex w-full cursor-pointer items-center gap-3 rounded-md px-3 py-2.5 text-left transition-colors",
                    index === active ? "bg-accent text-accent-foreground" : "text-muted-foreground"
                  )}
                >
                  <command.icon
                    className={cn(
                      "h-4 w-4 shrink-0 transition-colors",
                      index === active ? "text-primary" : "text-muted-foreground/70"
                    )}
                    aria-hidden="true"
                  />
                  <span className="flex-1 truncate text-sm text-foreground">{command.label}</span>
                  <span className="font-mono text-[10px] tracking-widest text-muted-foreground/70">
                    {command.hint}
                  </span>
                  {index === active && (
                    <CornerDownLeft className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                  )}
                </button>
              </div>
            ))
          )}
        </div>

        {/* 底部键位说明 */}
        <div className="flex items-center gap-4 border-t border-border px-4 py-2 font-mono text-[10px] tracking-widest text-muted-foreground/70">
          <span>↑↓ 选择</span>
          <span>⏎ 执行</span>
          <span className="ml-auto">CONSOLE</span>
        </div>
      </div>
    </div>
  );
}
