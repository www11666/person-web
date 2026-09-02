import Link from "next/link";
import { ShieldCheck, UserCircle, UserRound, UserRoundPlus } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/utils";
import { requireAdmin } from "@/lib/api";
import { UserActions } from "@/components/admin/user-actions";
import { CountUp } from "@/components/public/count-up";
import { HudPageHeader } from "@/components/admin/hud-page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const metadata = { title: "用户管理" };

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: { q?: string | string[] };
}) {
  // 页面自身强制 ADMIN 校验（中间件仅要求登录，USER 角色也能直接访问 /admin/users）
  const session = await requireAdmin();
  if (!session) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 py-20">
        <h1 className="text-2xl font-bold tracking-tight">无权访问</h1>
        <p className="text-center text-muted-foreground">
          仅管理员可管理用户。当前账号为普通用户，无法访问此页面。
        </p>
      </div>
    );
  }

  const q = String(searchParams.q ?? "").trim();

  const where: Record<string, unknown> = {};
  if (q) {
    where.OR = [
      { username: { contains: q } },
      { name: { contains: q } },
      { email: { contains: q } },
    ];
  }

  const users = await prisma.user.findMany({
    where,
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      username: true,
      name: true,
      email: true,
      role: true,
      avatar: true,
      createdAt: true,
      _count: { select: { posts: true } },
    },
  });

  // 与 API 路由返回形状保持一致：_count.posts → postCount
  const mappedUsers = users.map(({ _count, ...u }) => ({ ...u, postCount: _count.posts }));

  // 阵列读数走全量口径；检索态下仍展示全站构成
  const allUsers = q
    ? await prisma.user.findMany({
        select: { role: true, createdAt: true },
      })
    : mappedUsers;
  const monthAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
  const adminCount = allUsers.filter((u) => u.role === "ADMIN").length;
  const stats = [
    { label: "用户总数", value: allUsers.length, icon: UserRound },
    { label: "管理员", value: adminCount, icon: ShieldCheck },
    { label: "普通用户", value: allUsers.length - adminCount, icon: UserCircle },
    {
      label: "近 30 天注册",
      value: allUsers.filter((u) => u.createdAt.getTime() >= monthAgo).length,
      icon: UserRoundPlus,
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <HudPageHeader
        code="15"
        title="用户管理"
        sub="账号的角色、检索与治理"
        actions={
          <form action="/admin/users" method="get" className="flex flex-wrap items-center gap-2">
            <Input
              name="q"
              defaultValue={q}
              placeholder="搜索用户名 / 昵称 / 邮箱"
              className="w-56"
            />
            <Button type="submit" className="press">
              搜索
            </Button>
            {q && (
              <Link href="/admin/users">
                <Button variant="outline" type="button">
                  清除
                </Button>
              </Link>
            )}
          </form>
        }
      />

      {/* —— 阵列读数 —— */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {stats.map((stat, index) => (
          <Card
            key={stat.label}
            className="hud-panel ink-rise relative"
            style={{ "--rise-i": index } as React.CSSProperties}
          >
            <CardContent className="flex flex-col gap-3 p-5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] tracking-[0.22em] text-muted-foreground">
                  {stat.label}
                </span>
                <stat.icon className="h-3.5 w-3.5 text-primary/50" aria-hidden="true" />
              </div>
              <p className="text-[26px] font-semibold leading-none tracking-tight">
                <CountUp value={String(stat.value)} delay={index * 60} />
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* —— 用户列表 —— */}
      <Card className="hud-panel relative">
        <div className="hud-scan-clip" aria-hidden="true">
          <span className="hud-scan" />
        </div>
        <div className="flex items-baseline gap-2.5 border-b border-border px-5 py-4">
          <span className="font-mono text-[10px] tracking-[0.25em] text-primary/70">01</span>
          <h2 className="font-display text-base font-semibold">用户列表</h2>
          <span className="text-xs text-muted-foreground">
            共 <CountUp value={String(mappedUsers.length)} className="font-mono tabular" /> 个
          </span>
          {q && <span className="text-xs text-muted-foreground/70">已按关键词筛选</span>}
          <span className="ml-auto hidden font-mono text-[10px] tracking-widest text-muted-foreground/50 sm:block">
            按注册时间倒序
          </span>
        </div>
        {mappedUsers.length === 0 ? (
          <CardContent className="flex flex-col items-center gap-3 py-16">
            <UserRound className="h-6 w-6 text-muted-foreground/30" aria-hidden="true" />
            <p className="text-sm text-muted-foreground">没有找到用户，换个关键词试试</p>
          </CardContent>
        ) : (
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>用户名</TableHead>
                  <TableHead>昵称</TableHead>
                  <TableHead>邮箱</TableHead>
                  <TableHead>角色</TableHead>
                  <TableHead>文章数</TableHead>
                  <TableHead>注册时间</TableHead>
                  <TableHead className="text-right">操作</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {mappedUsers.map((user, index) => (
                  <TableRow
                    key={user.id}
                    className="console-row ink-rise"
                    style={{ "--rise-i": index } as React.CSSProperties}
                  >
                    <TableCell className="font-medium">{user.username}</TableCell>
                    <TableCell>{user.name}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {user.email ?? <span className="text-muted-foreground/45">—</span>}
                    </TableCell>
                    <TableCell>
                      <Badge variant={user.role === "ADMIN" ? "default" : "secondary"}>
                        {user.role === "ADMIN" ? "管理员" : "普通用户"}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono text-xs tabular">
                      <span
                        className={
                          user.postCount > 0
                            ? "text-foreground/85"
                            : "text-muted-foreground/45"
                        }
                      >
                        {user.postCount}
                      </span>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">
                      {formatDate(user.createdAt)}
                    </TableCell>
                    <TableCell className="text-right">
                      <UserActions
                        id={user.id}
                        name={user.name ?? user.username}
                        role={user.role}
                        isSelf={user.id === session.user.id}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        )}
      </Card>
    </div>
  );
}
