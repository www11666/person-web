"use client";

import {
  AppWindow,
  Braces,
  Database,
  FileUp,
  ImageIcon,
  KeyRound,
  Layers,
  LayoutDashboard,
  MessageSquare,
  Search,
  Server,
  Users,
} from "lucide-react";
import { SystemMetricsBar } from "@/components/admin/system-metrics-bar";
import { ArchitectureFlow, type ArchNode, type ArchStatus } from "@/components/admin/system-architecture";
import { ADMIN_NAV } from "@/components/admin/admin-nav";
import { useSystemMetrics } from "@/components/admin/use-system-metrics";

/**
 * 系统架构看板：指标条 + 编号节点流。后台 / 前台两个变体各画各的链路
 * （后台画会话门禁起的写路径，前台画登录墙起的读路径），共用取数与版式。
 */

export function SystemBoard({ variant }: { variant: "admin" | "public" }) {
  const { metrics, error, auto, busy, updatedAt, toggleAuto, refresh } = useSystemMetrics();

  const db: ArchStatus = !metrics
    ? { tone: "muted", label: error ? "探测失败" : "探活中" }
    : metrics.db.online
      ? { tone: "ok", label: "在线" }
      : { tone: "danger", label: "离线" };
  const dbKindLabel =
    metrics?.db.kind === "postgresql"
      ? "PostgreSQL"
      : metrics?.db.kind === "sqlite"
        ? "SQLite"
        : "数据库";
  // 版本串「SQLite 3.45.0」→「v3.45.0」，避免与卡标题品牌名重复
  const dbVersionShort = metrics?.db.version?.replace(/^(SQLite|PostgreSQL) /, "v");
  const runtime: ArchStatus = { tone: "ok", label: "运行中" };

  const adminMainline: ArchNode[] = [
    {
      code: "01",
      icon: KeyRound,
      title: "会话门禁",
      sub: "NextAuth · requireAdmin",
      desc: "登录会话经页面布局与 API 层双重校验，USER 角色不可见本区。",
      status: { tone: "muted", label: "就绪" },
    },
    {
      code: "02",
      icon: LayoutDashboard,
      title: "管理后台",
      sub: "Next.js App Router · /admin",
      // 模块数取自导航单一来源（含仪表盘），导航增删时文案自动跟随
      desc: `群青指令台皮肤，仪表盘与 ${ADMIN_NAV.length - 1} 个功能模块，侧栏与 ⌘K 面板统一导航。`,
      status: runtime,
    },
    {
      code: "03",
      icon: Braces,
      title: "API 层",
      sub: "/api/admin · zod 校验",
      desc: "统一 ok/fail 响应信封，requireAdmin / requireUser 分级鉴权，写入经 zod 校验。",
      status: runtime,
    },
    {
      code: "04",
      icon: Layers,
      title: "数据层",
      sub: "Prisma ORM",
      desc: "类型化查询与迁移，开发 SQLite / 生产 PostgreSQL 双 schema。",
      status: { tone: "muted", label: "就绪" },
    },
    {
      code: "05",
      icon: Database,
      title: dbKindLabel,
      sub: dbVersionShort,
      desc: "内容与用户数据落库，探活延迟同步在上方指标条。",
      status: db,
    },
  ];

  const publicMainline: ArchNode[] = [
    {
      code: "01",
      icon: KeyRound,
      title: "登录墙",
      sub: "NextAuth · withAuth",
      desc: "全站登录墙：未登录一律跳 /login 并带 callbackUrl，仅 /login、/register、验证码、RSS 与静态资源豁免。",
      status: { tone: "muted", label: "就绪" },
    },
    {
      code: "02",
      icon: AppWindow,
      title: "前台页面",
      sub: "Next.js App Router · /u/{user}",
      desc: "纸墨文人风双态主题，宋体标题 + 显影入场，默认随系统切换明暗。",
      status: runtime,
    },
    {
      code: "03",
      icon: Layers,
      title: "服务端渲染",
      sub: "RSC · async 直读",
      desc: "页面组件直接 await 数据层查询，读路径不设独立接口中转。",
      status: runtime,
    },
    {
      code: "04",
      icon: Layers,
      title: "数据层",
      sub: "Prisma ORM",
      desc: "仅读查询：文章、杂谈、说说、项目、友链、目标与重要日期。",
      status: { tone: "muted", label: "就绪" },
    },
    {
      code: "05",
      icon: Database,
      title: dbKindLabel,
      sub: dbVersionShort,
      desc: "与后台共享同一数据库，探活延迟同步在上方指标条。",
      status: db,
    },
  ];

  const adminSide: ArchNode[] = [
    {
      code: "S1",
      icon: Users,
      title: "用户与角色",
      sub: "USER / ADMIN 双角色",
      desc: "作者归属过滤：USER 仅见自己的内容，ADMIN 跨用户聚合管理。",
      status: { tone: "muted", label: "就绪" },
    },
    {
      code: "S2",
      icon: FileUp,
      title: "媒体写入",
      sub: "/api/admin/upload · public/uploads",
      desc: "封面 / 照片 / 音乐上传落 public/uploads，Docker 卷持久化。",
      status: { tone: "muted", label: "就绪" },
    },
    {
      code: "S3",
      icon: Server,
      title: "运行时",
      sub: metrics ? `Node ${metrics.runtime.nodeVersion} · ${metrics.host.platform}/${metrics.host.arch}` : undefined,
      desc: "本页正由该进程伺服；容器内部署时资源读数为宿主机视角。",
      status: runtime,
    },
  ];

  const publicSide: ArchNode[] = [
    {
      code: "S1",
      icon: Search,
      title: "站内搜索",
      sub: "/api/search · 登录可用",
      desc: "文章与杂谈的标题、摘要在服务端联合检索，限流防刷。",
      status: runtime,
    },
    {
      code: "S2",
      icon: MessageSquare,
      title: "评论",
      sub: "Giscus · GitHub Discussions",
      desc: "前台页评论由 Giscus 承载，仓库配置在构建期注入，不落本地库。",
      status: { tone: "muted", label: "外部" },
    },
    {
      code: "S3",
      icon: ImageIcon,
      title: "媒体资源",
      sub: "照片 / 音乐 / 壁纸 · /uploads 静态资源",
      desc: "图片音频直出静态卷，壁纸支持视频与网页两种形态；媒体读随全站纳入登录墙。",
      status: { tone: "muted", label: "就绪" },
    },
  ];

  const isAdmin = variant === "admin";

  return (
    <div className="flex flex-col gap-6">
      <SystemMetricsBar
        metrics={metrics}
        error={error}
        auto={auto}
        busy={busy}
        updatedAt={updatedAt}
        onToggleAuto={toggleAuto}
        onRefresh={refresh}
      />
      <FlowSection
        no="01"
        title="主链路"
        sub={isAdmin ? "请求自会话门禁到落库的写路径" : "登录用户自门禁到数据的读路径"}
        nodes={isAdmin ? adminMainline : publicMainline}
      />
      <FlowSection no="02" title="支线" sub="主链路依赖的旁路能力" nodes={isAdmin ? adminSide : publicSide} connected={false} />
    </div>
  );
}

/** 一段架构分区：编号头 + 节点流（外板坐标纸纹，内卡自准星括） */
function FlowSection({
  no,
  title,
  sub,
  nodes,
  connected = true,
}: {
  no: string;
  title: string;
  sub: string;
  nodes: ArchNode[];
  connected?: boolean;
}) {
  return (
    <section className="hud-panel relative">
      <div className="flex items-baseline gap-2.5 border-b border-border px-5 py-4">
        <span className="font-mono text-[10px] tracking-[0.25em] text-primary/70">{no}</span>
        <h2 className="font-display text-base font-semibold">{title}</h2>
        <span className="text-xs text-muted-foreground">{sub}</span>
      </div>
      <div className="p-5">
        <ArchitectureFlow nodes={nodes} connected={connected} />
      </div>
    </section>
  );
}
