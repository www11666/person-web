import Link from "next/link";
import { Link2, Plus } from "lucide-react";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/utils";
import { CountUp } from "@/components/public/count-up";
import { HudPageHeader } from "@/components/admin/hud-page-header";
import { FriendActions } from "@/components/admin/friend-actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const metadata = { title: "友链管理" };

export default async function AdminFriendsPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");

  const userScope =
    session.user.role === "ADMIN" ? {} : { userId: session.user.id };

  const friends = await prisma.friend.findMany({
    where: { ...userScope },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
  });

  return (
    <div className="flex flex-col gap-6">
      <HudPageHeader
        code="06"
        title="友链管理"
        sub="友邻站点的陈列与维护"
        actions={
          <Link href="/admin/friends/new">
            <Button className="press">
              <Plus className="h-4 w-4" aria-hidden="true" />
              添加友链
            </Button>
          </Link>
        }
      />

      {/* —— 友链列表 —— */}
      <Card className="hud-panel relative">
        <div className="hud-scan-clip" aria-hidden="true">
          <span className="hud-scan" />
        </div>
        <div className="flex items-baseline gap-2.5 border-b border-border px-5 py-4">
          <span className="font-mono text-[10px] tracking-[0.25em] text-primary/70">01</span>
          <h2 className="font-display text-base font-semibold">友链列表</h2>
          <span className="text-xs text-muted-foreground">
            共 <CountUp value={String(friends.length)} className="font-mono tabular" /> 个
          </span>
          <span className="ml-auto hidden font-mono text-[10px] tracking-widest text-muted-foreground/50 sm:block">
            按排序码陈列
          </span>
        </div>
        {friends.length === 0 ? (
          <CardContent className="flex flex-col items-center gap-3 py-16">
            <Link2 className="h-6 w-6 text-muted-foreground/30" aria-hidden="true" />
            <p className="text-sm text-muted-foreground">还没有友链，第一位友邻从这里开始</p>
            <Link
              href="/admin/friends/new"
              className="underline-accent text-sm text-primary transition-colors hover:text-primary/80"
            >
              添加第一位友邻
            </Link>
          </CardContent>
        ) : (
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>名称</TableHead>
                  <TableHead>链接</TableHead>
                  <TableHead>排序</TableHead>
                  <TableHead>日期</TableHead>
                  <TableHead className="text-right">操作</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {friends.map((friend, index) => (
                  <TableRow
                    key={friend.id}
                    className="console-row ink-rise"
                    style={{ "--rise-i": index } as React.CSSProperties}
                  >
                    <TableCell className="font-medium">{friend.name}</TableCell>
                    <TableCell className="max-w-[260px] truncate">
                      <a
                        href={friend.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline-accent text-primary/90 transition-colors hover:text-primary"
                      >
                        {friend.url}
                      </a>
                    </TableCell>
                    <TableCell className="font-mono text-xs tabular text-muted-foreground">
                      {friend.sortOrder}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">
                      {formatDate(friend.createdAt)}
                    </TableCell>
                    <TableCell>
                      <FriendActions id={friend.id} name={friend.name} />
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
