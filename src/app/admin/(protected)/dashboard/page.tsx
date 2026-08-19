import Link from "next/link";
import {
  FileText,
  CheckCircle2,
  PenLine,
  FolderOpen,
  Tags,
  Eye,
  ArrowRight,
} from "lucide-react";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default async function DashboardPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");

  const authorScope =
    session.user.role === "ADMIN" ? {} : { authorId: session.user.id };
  const userScope =
    session.user.role === "ADMIN" ? {} : { userId: session.user.id };

  const [postCount, publishedCount, categoryCount, tagCount, totalViews, recentPosts] =
    await Promise.all([
      prisma.post.count({ where: { ...authorScope } }),
      prisma.post.count({ where: { status: "PUBLISHED", ...authorScope } }),
      prisma.category.count({ where: { ...userScope } }),
      prisma.tag.count({ where: { ...userScope } }),
      prisma.post.aggregate({
        where: { ...authorScope },
        _sum: { views: true },
      }),
      prisma.post.findMany({
        where: { ...authorScope },
        orderBy: { updatedAt: "desc" },
        take: 5,
        select: {
          id: true,
          title: true,
          slug: true,
          status: true,
          views: true,
          publishedAt: true,
          updatedAt: true,
          category: { select: { name: true } },
        },
      }),
    ]);

  const stats = [
    { label: "文章总数", value: postCount, icon: FileText },
    { label: "已发布", value: publishedCount, icon: CheckCircle2 },
    { label: "草稿", value: postCount - publishedCount, icon: PenLine },
    { label: "分类", value: categoryCount, icon: FolderOpen },
    { label: "标签", value: tagCount, icon: Tags },
    { label: "总浏览量", value: totalViews._sum.views ?? 0, icon: Eye },
  ];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">仪表盘</h1>
        <Link href="/admin/posts/new">
          <Button>写文章</Button>
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        {stats.map((stat) => (
          <Card key={stat.label}>
            <CardContent className="flex flex-col gap-2 p-5">
              <div className="flex items-center gap-2 text-muted-foreground">
                <stat.icon className="h-4 w-4" />
                <span className="text-xs">{stat.label}</span>
              </div>
              <p className="text-2xl font-bold tracking-tight">{stat.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle>最近更新</CardTitle>
          <Link
            href="/admin/posts"
            className="inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-primary"
          >
            全部文章
            <ArrowRight className="h-4 w-4" />
          </Link>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>标题</TableHead>
                <TableHead>状态</TableHead>
                <TableHead>分类</TableHead>
                <TableHead>浏览量</TableHead>
                <TableHead>更新时间</TableHead>
                <TableHead className="text-right">操作</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recentPosts.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-10 text-center text-muted-foreground">
                    暂无文章，点击右上角「写文章」开始创作
                  </TableCell>
                </TableRow>
              ) : (
                recentPosts.map((post) => (
                  <TableRow key={post.id}>
                    <TableCell className="max-w-[240px] truncate font-medium">
                      {post.title}
                    </TableCell>
                    <TableCell>
                      <Badge variant={post.status === "PUBLISHED" ? "success" : "secondary"}>
                        {post.status === "PUBLISHED" ? "已发布" : "草稿"}
                      </Badge>
                    </TableCell>
                    <TableCell>{post.category.name}</TableCell>
                    <TableCell>{post.views}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {formatDate(post.updatedAt)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Link
                        href={`/admin/posts/${post.id}/edit`}
                        className="text-sm text-primary transition-colors hover:underline"
                      >
                        编辑
                      </Link>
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
