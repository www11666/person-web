import Link from "next/link";
import { Plus } from "lucide-react";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/utils";
import { FriendActions } from "@/components/admin/friend-actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">友链管理</h1>
        <Link href="/admin/friends/new">
          <Button>
            <Plus className="h-4 w-4" />
            添加友链
          </Button>
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>友链列表（共 {friends.length} 个）</CardTitle>
        </CardHeader>
        <CardContent>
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
              {friends.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="py-12 text-center text-muted-foreground">
                    还没有友链
                  </TableCell>
                </TableRow>
              ) : (
                friends.map((friend) => (
                  <TableRow key={friend.id}>
                    <TableCell className="font-medium">{friend.name}</TableCell>
                    <TableCell>
                      <a
                        href={friend.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-primary hover:underline"
                      >
                        {friend.url}
                      </a>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{friend.sortOrder}</TableCell>
                    <TableCell className="text-muted-foreground">{formatDate(friend.createdAt)}</TableCell>
                    <TableCell>
                      <FriendActions id={friend.id} name={friend.name} />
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
