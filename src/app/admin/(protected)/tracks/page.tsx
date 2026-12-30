import { BatchMediaUpload } from "@/components/admin/batch-media-upload";
import Link from "next/link";
import { Disc3, Link2, Music, Plus, Upload } from "lucide-react";
import { requireUser } from "@/lib/api";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/utils";
import { CountUp } from "@/components/public/count-up";
import { HudPageHeader } from "@/components/admin/hud-page-header";
import { TrackActions } from "@/components/admin/track-actions";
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

export const metadata = { title: "音乐管理" };

/** 来源方章：上传 / QQ 音乐 / 外链三族分色，其余归舱灰 */
function sourceFlag(sourceType: string) {
  if (sourceType === "upload") return { cls: "flag flag-ok", label: "已上传" };
  if (sourceType === "qqmusic") return { cls: "flag flag-accent", label: "QQ音乐" };
  return { cls: "flag flag-muted", label: "外部链接" };
}

export default async function AdminTracksPage() {
  const session = await requireUser();
  if (!session) redirect("/login");

  const userScope = { userId: session.user.id };

  const tracks = await prisma.track.findMany({
    where: { ...userScope },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
  });

  // 阵列读数由已取列表派生：来源三族分布
  const stats = [
    { label: "曲目总数", value: tracks.length, icon: Music },
    {
      label: "已上传",
      value: tracks.filter((t) => t.sourceType === "upload").length,
      icon: Upload,
    },
    {
      label: "QQ音乐",
      value: tracks.filter((t) => t.sourceType === "qqmusic").length,
      icon: Disc3,
    },
    {
      label: "外部链接",
      value: tracks.filter((t) => t.sourceType !== "upload" && t.sourceType !== "qqmusic").length,
      icon: Link2,
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <HudPageHeader
        code="08"
        title="音乐管理"
        sub="播放列表的曲目维护与排序"
        actions={
          <Link href="/admin/tracks/new">
            <Button className="press">
              <Plus className="h-4 w-4" aria-hidden="true" />
              添加歌曲
            </Button>
          </Link>
        }
      />
      <BatchMediaUpload kind="tracks" />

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

      {/* —— 曲目列表 —— */}
      <Card className="hud-panel relative">
        <div className="hud-scan-clip" aria-hidden="true">
          <span className="hud-scan" />
        </div>
        <div className="flex items-baseline gap-2.5 border-b border-border px-5 py-4">
          <span className="font-mono text-[10px] tracking-[0.25em] text-primary/70">01</span>
          <h2 className="font-display text-base font-semibold">曲目列表</h2>
          <span className="text-xs text-muted-foreground">
            共 <CountUp value={String(tracks.length)} className="font-mono tabular" /> 首
          </span>
          <span className="ml-auto hidden font-mono text-[10px] tracking-widest text-muted-foreground/50 sm:block">
            按播放顺序陈列
          </span>
        </div>
        {tracks.length === 0 ? (
          <CardContent className="flex flex-col items-center gap-3 py-16">
            <Music className="h-6 w-6 text-muted-foreground/30" aria-hidden="true" />
            <p className="text-sm text-muted-foreground">还没有歌曲，点唱机是空的</p>
            <Link
              href="/admin/tracks/new"
              className="underline-accent text-sm text-primary transition-colors hover:text-primary/80"
            >
              添加第一首歌曲
            </Link>
          </CardContent>
        ) : (
          <CardContent className="p-0">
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
                {tracks.map((track, index) => {
                  const source = sourceFlag(track.sourceType);
                  return (
                    <TableRow
                      key={track.id}
                      className="console-row ink-rise"
                      style={{ "--rise-i": index } as React.CSSProperties}
                    >
                      <TableCell className="max-w-[220px] truncate font-medium">
                        {track.title}
                      </TableCell>
                      <TableCell className="max-w-[160px] truncate text-muted-foreground">
                        {track.artist}
                      </TableCell>
                      <TableCell>
                        <span className={`console-stamp ${source.cls}`} style={{ "--rise-i": index } as React.CSSProperties}>
                          <span className="flag-dot" aria-hidden="true" />
                          {source.label}
                        </span>
                      </TableCell>
                      <TableCell className="font-mono text-xs tabular text-muted-foreground">
                        {track.sortOrder}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-muted-foreground">
                        {formatDate(track.createdAt)}
                      </TableCell>
                      <TableCell>
                        <TrackActions id={track.id} title={track.title} />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        )}
      </Card>
    </div>
  );
}
