import Link from "next/link";
import { CheckCircle2, Flag, Gauge, Plus, Target } from "lucide-react";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/utils";
import { GoalActions } from "@/components/admin/goal-actions";
import { CountUp } from "@/components/public/count-up";
import { HudPageHeader } from "@/components/admin/hud-page-header";
import { Badge } from "@/components/ui/badge";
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

  // 阵列读数由已取列表派生
  const doneCount = goals.filter((g) => g.done).length;
  const avgProgress = goals.length
    ? Math.round(goals.reduce((sum, g) => sum + g.progress, 0) / goals.length)
    : 0;
  const stats = [
    { label: "目标总数", value: goals.length, icon: Target },
    { label: "进行中", value: goals.length - doneCount, icon: Flag },
    { label: "已完成", value: doneCount, icon: CheckCircle2 },
    { label: "平均进度", value: avgProgress, icon: Gauge, suffix: "%" },
  ];

  return (
    <div className="flex flex-col gap-6">
      <HudPageHeader
        code="12"
        title="目标管理"
        sub="目标的立项、推进与了结"
        actions={
          <Link href="/admin/goals/new">
            <Button className="press">
              <Plus className="h-4 w-4" aria-hidden="true" />
              添加目标
            </Button>
          </Link>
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
                {"suffix" in stat && stat.suffix ? (
                  <span className="ml-1 text-sm font-normal text-muted-foreground">
                    {stat.suffix}
                  </span>
                ) : null}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* —— 目标列表 —— */}
      <Card className="hud-panel relative">
        <div className="hud-scan-clip" aria-hidden="true">
          <span className="hud-scan" />
        </div>
        <div className="flex items-baseline gap-2.5 border-b border-border px-5 py-4">
          <span className="font-mono text-[10px] tracking-[0.25em] text-primary/70">01</span>
          <h2 className="font-display text-base font-semibold">目标列表</h2>
          <span className="text-xs text-muted-foreground">
            共 <CountUp value={String(goals.length)} className="font-mono tabular" /> 个
          </span>
          <span className="ml-auto hidden font-mono text-[10px] tracking-widest text-muted-foreground/50 sm:block">
            按排序码陈列
          </span>
        </div>
        {goals.length === 0 ? (
          <CardContent className="flex flex-col items-center gap-3 py-16">
            <Target className="h-6 w-6 text-muted-foreground/30" aria-hidden="true" />
            <p className="text-sm text-muted-foreground">还没有目标，立一个够得着的</p>
            <Link
              href="/admin/goals/new"
              className="underline-accent text-sm text-primary transition-colors hover:text-primary/80"
            >
              立第一个目标
            </Link>
          </CardContent>
        ) : (
          <CardContent className="p-0">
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
                {goals.map((goal, index) => (
                  <TableRow
                    key={goal.id}
                    className="console-row ink-rise"
                    style={{ "--rise-i": index } as React.CSSProperties}
                  >
                    <TableCell className="max-w-xs">
                      <p className="truncate font-medium">{goal.title}</p>
                      {goal.detail && (
                        <p className="truncate text-xs text-muted-foreground">{goal.detail}</p>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        <div className="h-1 w-16 bg-muted">
                          <div
                            className="console-fill h-full bg-primary/80"
                            style={
                              {
                                width: `${goal.progress}%`,
                                "--rise-i": index,
                              } as React.CSSProperties
                            }
                          />
                        </div>
                        <span className="font-mono text-xs tabular text-muted-foreground">
                          {goal.progress}%
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      {goal.done ? (
                        <Badge variant="success">已完成</Badge>
                      ) : (
                        <Badge variant="outline">进行中</Badge>
                      )}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">
                      {formatDate(goal.createdAt)}
                    </TableCell>
                    <TableCell>
                      <GoalActions id={goal.id} title={goal.title} />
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
