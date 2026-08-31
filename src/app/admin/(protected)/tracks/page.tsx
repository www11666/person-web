import Link from "next/link";
import { Plus, Music } from "lucide-react";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/utils";
import { TrackActions } from "@/components/admin/track-actions";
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

export const metadata = { title: "音乐管理" };

export default async function AdminTracksPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");

  const userScope =
    session.user.role === "ADMIN" ? {} : { userId: session.user.id };

  const tracks = await prisma.track.findMany({
    where: { ...userScope },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">音乐管理</h1>
        <Link href="/admin/tracks/new">
          <Button>
            <Plus className="h-4 w-4" />
            添加歌曲
          </Button>
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>歌曲列表（共 {tracks.length} 首）</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>歌曲名</TableHead>
                <TableHead>歌手</TableHead>
                <TableHead>来源</TableHead>
                <TableHead>排序</TableHead>
                <TableHead>日期</TableHead>
                <TableHead className="text-right">操作</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tracks.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-12 text-center text-muted-foreground">
                    <Music className="mx-auto mb-2 h-8 w-8 opacity-30" />
                    还没有歌曲，点击「添加歌曲」开始导入
                  </TableCell>
                </TableRow>
              ) : (
                tracks.map((track) => (
                  <TableRow key={track.id}>
                    <TableCell className="font-medium">{track.title}</TableCell>
                    <TableCell className="text-muted-foreground">{track.artist}</TableCell>
                    <TableCell>
                      <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                        {track.sourceType === "upload" ? "已上传" : track.sourceType === "qqmusic" ? "QQ音乐" : "外部链接"}
                      </span>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{track.sortOrder}</TableCell>
                    <TableCell className="text-muted-foreground">{formatDate(track.createdAt)}</TableCell>
                    <TableCell>
                      <TrackActions id={track.id} title={track.title} />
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
