import {
  LayoutDashboard,
  FileText,
  Newspaper,
  FolderGit2,
  StickyNote,
  Link2,
  MessageSquare,
  FolderOpen,
  Tags,
  Music,
  ImageIcon,
  Wallpaper,
  Target,
  CalendarHeart,
  UserCircle,
  Settings,
  Network,
  Globe,
  Trash2,
  type LucideIcon,
} from "lucide-react";

/**
 * 后台导航单一来源：侧栏 / 页头面包屑 / 命令面板共用。
 * code 是模块编号（HUD 指令台语义），en 是命令面板的检索别名。
 */
export type AdminNavItem = {
  href: string;
  label: string;
  en: string;
  code: string;
  icon: LucideIcon;
  /** 仅管理员可见 */
  adminOnly?: boolean;
  /** 审核操作（登录即可，但语义上属于管护区） */
  group: string;
};

export const NAV_GROUPS = [
  "总览",
  "创作",
  "社区",
  "媒体",
  "体系",
  "系统",
] as const;

export const ADMIN_NAV: AdminNavItem[] = [
  { href: "/admin/maintenance", label: "备份与维护", en: "backup restore maintenance errors", code: "19", icon: Settings, group: "系统", adminOnly: true },
  { href: "/admin/dashboard", label: "我的工作台", en: "dashboard overview workspace", code: "00", icon: LayoutDashboard, group: "总览" },
  { href: "/admin/posts", label: "文章管理", en: "posts", code: "01", icon: FileText, group: "创作" },
  { href: "/admin/essays", label: "杂谈管理", en: "essays", code: "02", icon: Newspaper, group: "创作" },
  { href: "/admin/notes", label: "说说管理", en: "notes moments", code: "03", icon: StickyNote, group: "创作" },
  { href: "/admin/projects", label: "项目管理", en: "projects", code: "04", icon: FolderGit2, group: "创作" },
  { href: "/admin/trash", label: "回收站", en: "trash restore", code: "15", icon: Trash2, group: "创作" },
  { href: "/admin/comments", label: "评论审核", en: "comments moderation", code: "05", icon: MessageSquare, group: "社区" },
  { href: "/admin/friends", label: "友链管理", en: "friends links", code: "06", icon: Link2, group: "社区" },
  { href: "/admin/photos", label: "照片管理", en: "photos gallery", code: "07", icon: ImageIcon, group: "媒体" },
  { href: "/admin/tracks", label: "音乐管理", en: "music tracks", code: "08", icon: Music, group: "媒体" },
  { href: "/admin/wallpapers", label: "壁纸背景", en: "wallpapers", code: "09", icon: Wallpaper, group: "媒体" },
  { href: "/admin/categories", label: "分类管理", en: "categories", code: "10", icon: FolderOpen, group: "体系" },
  { href: "/admin/tags", label: "标签管理", en: "tags", code: "11", icon: Tags, group: "体系" },
  { href: "/admin/goals", label: "目标管理", en: "goals", code: "12", icon: Target, group: "体系" },
  { href: "/admin/milestones", label: "重要日期", en: "milestones dates", code: "13", icon: CalendarHeart, group: "体系" },
  // 个人资料是每个登录用户自己的（昵称/头像/密码），后端为 requireUser，非管理员亦可见
  { href: "/admin/profile", label: "个人资料", en: "profile account", code: "14", icon: UserCircle, group: "总览" },
  { href: "/admin/settings", label: "站点设置", en: "site settings", code: "16", icon: Settings, group: "系统", adminOnly: true },
  // 系统架构两页分画：后台写路径 / 前台读路径（全站在登录墙内），均含宿主指标，仅管理员可见
  { href: "/admin/system", label: "后台架构", en: "admin system architecture", code: "17", icon: Network, group: "系统", adminOnly: true },
  { href: "/admin/system/public", label: "前台架构", en: "front site architecture", code: "18", icon: Globe, group: "系统", adminOnly: true },
];

/** 按当前路径解析模块（最长前缀命中，new/[id] 子路径归入列表模块） */
export function resolveActiveNav(pathname: string): AdminNavItem | undefined {
  return [...ADMIN_NAV]
    .filter((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0];
}
