import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/utils";
import { requireAdmin } from "@/lib/api";
import { UserActions } from "@/components/admin/user-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">用户管理</h1>
        <form action="/admin/users" method="get" className="flex flex-wrap items-center gap-2">
          <Input
            name="q"
            defaultValue={q}
            placeholder="搜索用户名 / 昵称 / 邮箱"
            className="w-64"
          />
          <Button type="submit">搜索</Button>
          {q && (
            <Link href="/admin/users">
              <Button variant="outline" type="button">
                清除
              </Button>
            </Link>
          )}
        </form>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>用户列表（共 {mappedUsers.length} 个）</CardTitle>
        </CardHeader>
        <CardContent>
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
              {mappedUsers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-12 text-center text-muted-foreground">
                    没有找到用户
                  </TableCell>
                </TableRow>
              ) : (
                mappedUsers.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell className="font-medium">{user.username}</TableCell>
                    <TableCell>{user.name}</TableCell>
                    <TableCell className="text-muted-foreground">{user.email ?? "—"}</TableCell>
                    <TableCell>
                      <Badge variant={user.role === "ADMIN" ? "default" : "secondary"}>
                        {user.role === "ADMIN" ? "管理员" : "普通用户"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{user.postCount}</TableCell>
                    <TableCell className="text-muted-foreground">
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
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
