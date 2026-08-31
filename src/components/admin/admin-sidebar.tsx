"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  LayoutDashboard,
  FileText,
  FolderOpen,
  Tags,
  Settings,
  ExternalLink,
  LogOut,
  Newspaper,
  FolderGit2,
  StickyNote,
  Link2,
  MessageSquare,
  UserCircle,
  Users,
  Music,
  ImageIcon,
  Wallpaper,
  Target,
  CalendarHeart,
} from "lucide-react";
import { cn } from "@/lib/utils";

const CONTENT_GROUP = "内容管理";
const SYSTEM_GROUP = "系统设置";

const COMMON_ITEMS = [
  { href: "/admin/dashboard", label: "仪表盘", icon: LayoutDashboard },
  { href: "/admin/posts", label: "文章管理", icon: FileText, group: CONTENT_GROUP },
  { href: "/admin/essays", label: "杂谈管理", icon: Newspaper, group: CONTENT_GROUP },
  { href: "/admin/projects", label: "项目管理", icon: FolderGit2, group: CONTENT_GROUP },
  { href: "/admin/notes", label: "说说管理", icon: StickyNote, group: CONTENT_GROUP },
  { href: "/admin/friends", label: "友链管理", icon: Link2, group: CONTENT_GROUP },
  { href: "/admin/comments", label: "评论审核", icon: MessageSquare, group: CONTENT_GROUP },
  { href: "/admin/categories", label: "分类管理", icon: FolderOpen, group: CONTENT_GROUP },
  { href: "/admin/tags", label: "标签管理", icon: Tags, group: CONTENT_GROUP },
  { href: "/admin/tracks", label: "音乐管理", icon: Music, group: CONTENT_GROUP },
  { href: "/admin/photos", label: "照片管理", icon: ImageIcon, group: CONTENT_GROUP },
  { href: "/admin/wallpapers", label: "壁纸背景", icon: Wallpaper, group: CONTENT_GROUP },
  { href: "/admin/goals", label: "目标管理", icon: Target, group: CONTENT_GROUP },
  { href: "/admin/milestones", label: "重要日期", icon: CalendarHeart, group: CONTENT_GROUP },
  // 个人资料是每个登录用户自己的（昵称/头像/密码），后端为 requireUser，非管理员亦可见
  { href: "/admin/profile", label: "个人资料", icon: UserCircle },
];
const ADMIN_ITEMS = [
  { href: "/admin/users", label: "用户管理", icon: Users, group: SYSTEM_GROUP },
  { href: "/admin/settings", label: "站点设置", icon: Settings, group: SYSTEM_GROUP },
];

export function AdminSidebar({
  open,
  onClose,
  isAdmin,
  username,
}: {
  open: boolean;
  onClose: () => void;
  isAdmin: boolean;
  username: string;
}) {
  const pathname = usePathname();

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-border bg-card transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] lg:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex h-16 items-center gap-2 border-b border-border px-6">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground">
            B
          </span>
          <span className="font-bold tracking-tight">博客管理后台</span>
        </div>

        <nav className="flex flex-1 flex-col gap-1 p-4 overflow-y-auto">
          {(() => {
            const allItems = [...COMMON_ITEMS, ...(isAdmin ? ADMIN_ITEMS : [])];
            const groups: { label: string; items: typeof allItems }[] = [];
            let currentGroup = "";
            for (const item of allItems) {
              const g = item.group ?? "";
              if (g && g !== currentGroup) {
                currentGroup = g;
                groups.push({ label: g, items: [] });
              }
              if (groups.length === 0) groups.push({ label: "", items: [] });
              groups[groups.length - 1].items.push(item);
            }
            return groups.map((group, gi) => (
              <div key={gi} className="flex flex-col gap-0.5">
                {group.label && (
                  <p className="mb-1 mt-3 px-3 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground/60 first:mt-0">
                    {group.label}
                  </p>
                )}
                {group.items.map((item) => {
                  const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={onClose}
                      className={cn(
                        "relative flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground",
                        active && "bg-accent text-accent-foreground"
                      )}
                    >
                      {active && (
                        <span className="absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-r bg-primary" />
                      )}
                      <item.icon className="h-4 w-4" />
                      {item.label}
                    </Link>
                  );
                })}
              </div>
            ));
          })()}
        </nav>

        <div className="flex flex-col gap-1 border-t border-border p-4">
          <Link
            href={`/u/${username}`}
            target="_blank"
            className="flex items-center gap-3 rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
          >
            <ExternalLink className="h-4 w-4" />
            查看前台
          </Link>
          <button
            type="button"
            onClick={() => signOut({ callbackUrl: "/admin/login" })}
            className="flex items-center gap-3 rounded-md px-3 py-2 text-left text-sm text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
          >
            <LogOut className="h-4 w-4" />
            退出登录
          </button>
        </div>
      </aside>
    </>
  );
}
