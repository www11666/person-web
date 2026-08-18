/** 前台主导航配置 */
export interface NavItem {
  label: string;
  href: string;
}

export const NAV_ITEMS: NavItem[] = [
  { label: "首页", href: "/" },
  { label: "归档", href: "/archive" },
  { label: "杂谈", href: "/essay" },
  { label: "项目", href: "/project" },
  { label: "说说", href: "/note" },
  { label: "友链", href: "/friend" },
  { label: "标签", href: "/tag" },
  { label: "关于", href: "/about" },
];
