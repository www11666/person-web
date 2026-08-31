import Link from "next/link";
import { Plus } from "lucide-react";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/utils";
import { GoalActions } from "@/components/admin/goal-actions";
import { Badge } from "@/components/ui/badge";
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

export const metadata = { title: "目标管理" };

export default async function AdminGoalsPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");

  const userScope =
    session.user.role === "ADMIN" ? {} : { userId: session.user.id };

  const goals = await prisma.goal.findMany({
    where: { ...userScope },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">目标管理</h1>
        <Link href="/admin/goals/new">
          <Button>
            <Plus className="h-4 w-4" />
            添加目标
          </Button>
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>目标列表（共 {goals.length} 个）</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>目标</TableHead>
                <TableHead>进度</TableHead>
                <TableHead>状态</TableHead>
                <TableHead>日期</TableHead>
                <TableHead className="text-right">操作</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {goals.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="py-12 text-center text-muted-foreground">
                    还没有目标
                  </TableCell>
                </TableRow>
              ) : (
                goals.map((goal) => (
                  <TableRow key={goal.id}>
                    <TableCell className="max-w-xs">
                      <p className="truncate font-medium">{goal.title}</p>
                      {goal.detail && (
                        <p className="truncate text-xs text-muted-foreground">{goal.detail}</p>
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground">{goal.progress}%</TableCell>
                    <TableCell>
                      {goal.done ? (
                        <Badge variant="success">已完成</Badge>
                      ) : (
                        <Badge variant="outline">进行中</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground">{formatDate(goal.createdAt)}</TableCell>
                    <TableCell>
                      <GoalActions id={goal.id} title={goal.title} />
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
