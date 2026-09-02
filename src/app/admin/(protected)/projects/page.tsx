import Link from "next/link";
import { FolderGit2, Plus } from "lucide-react";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { parseStringArray } from "@/lib/utils";
import { CountUp } from "@/components/public/count-up";
import { HudPageHeader } from "@/components/admin/hud-page-header";
import { ProjectActions } from "@/components/admin/project-actions";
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

export const metadata = { title: "项目管理" };

export default async function AdminProjectsPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");

  const userScope =
    session.user.role === "ADMIN" ? {} : { userId: session.user.id };

  const projects = await prisma.project.findMany({
    where: { ...userScope },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
  });

  const linkedCount = projects.filter((p) => p.link).length;

  return (
    <div className="flex flex-col gap-6">
      <HudPageHeader
        code="04"
        title="项目管理"
        sub="项目档案的整理与对外展示"
        actions={
          <Link href="/admin/projects/new">
            <Button className="press">
              <Plus className="h-4 w-4" aria-hidden="true" />
              新建项目
            </Button>
          </Link>
        }
      />

      {/* —— 项目列表 —— */}
      <Card className="hud-panel relative">
        <div className="hud-scan-clip" aria-hidden="true">
          <span className="hud-scan" />
        </div>
        <div className="flex items-baseline gap-2.5 border-b border-border px-5 py-4">
          <span className="font-mono text-[10px] tracking-[0.25em] text-primary/70">01</span>
          <h2 className="font-display text-base font-semibold">项目列表</h2>
          <span className="text-xs text-muted-foreground">
            共 <CountUp value={String(projects.length)} className="font-mono tabular" /> 个
          </span>
          <span className="ml-auto hidden font-mono text-[10px] tracking-widest text-muted-foreground/50 sm:block">
            {linkedCount} 个附外链 · 按排序码陈列
          </span>
        </div>
        {projects.length === 0 ? (
          <CardContent className="flex flex-col items-center gap-3 py-16">
            <FolderGit2 className="h-6 w-6 text-muted-foreground/30" aria-hidden="true" />
            <p className="text-sm text-muted-foreground">还没有项目，第一件作品从这里归档</p>
            <Link
              href="/admin/projects/new"
              className="underline-accent text-sm text-primary transition-colors hover:text-primary/80"
            >
              新建第一个项目
            </Link>
          </CardContent>
        ) : (
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>名称</TableHead>
                  <TableHead>标签</TableHead>
                  <TableHead>链接</TableHead>
                  <TableHead className="text-right">操作</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {projects.map((project, index) => (
                  <TableRow
                    key={project.id}
                    className="console-row ink-rise"
                    style={{ "--rise-i": index } as React.CSSProperties}
                  >
                    <TableCell className="max-w-[260px] truncate font-medium">
                      {project.title}
                    </TableCell>
                    <TableCell className="max-w-[220px] truncate text-muted-foreground">
                      {parseStringArray(project.tags).join("、") || "—"}
                    </TableCell>
                    <TableCell className="max-w-[200px] truncate">
                      {project.link ? (
                        <a
                          href={project.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="underline-accent text-primary/90 transition-colors hover:text-primary"
                        >
                          {project.link}
                        </a>
                      ) : (
                        <span className="text-muted-foreground/45">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <ProjectActions id={project.id} title={project.title} />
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
