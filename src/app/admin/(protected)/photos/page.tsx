import { BatchMediaUpload } from "@/components/admin/batch-media-upload";
import Link from "next/link";
import { CalendarRange, Camera, ImagePlus, ImageIcon, Plus } from "lucide-react";
import { requireUser } from "@/lib/api";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/utils";
import { CountUp } from "@/components/public/count-up";
import { HudPageHeader } from "@/components/admin/hud-page-header";
import { PhotoActions } from "@/components/admin/photo-actions";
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

export const metadata = { title: "照片管理" };

export default async function AdminPhotosPage() {
  const session = await requireUser();
  if (!session) redirect("/login");

  const userScope = { userId: session.user.id };

  const photos = await prisma.photo.findMany({
    where: { ...userScope },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
  });

  // 阵列读数由已取列表派生，不追加查询
  const monthAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
  const monthKey = `${new Date().getFullYear()}-${new Date().getMonth()}`;
  const stats = [
    { label: "照片总数", value: photos.length, icon: Camera },
    {
      label: "覆盖月份",
      value: new Set(photos.map((p) => p.month).filter(Boolean)).size,
      icon: CalendarRange,
    },
    {
      label: "近 30 天",
      value: photos.filter((p) => p.createdAt.getTime() >= monthAgo).length,
      icon: ImagePlus,
    },
    {
      label: "本月新增",
      value: photos.filter(
        (p) => `${p.createdAt.getFullYear()}-${p.createdAt.getMonth()}` === monthKey
      ).length,
      icon: ImageIcon,
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <HudPageHeader
        code="07"
        title="照片管理"
        sub="影像的归档、排序与注解"
        actions={
          <Link href="/admin/photos/new">
            <Button className="press">
              <Plus className="h-4 w-4" aria-hidden="true" />
              添加照片
            </Button>
          </Link>
        }
      />
      <BatchMediaUpload kind="photos" />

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

      {/* —— 照片列表 —— */}
      <Card className="hud-panel relative">
        <div className="hud-scan-clip" aria-hidden="true">
          <span className="hud-scan" />
        </div>
        <div className="flex items-baseline gap-2.5 border-b border-border px-5 py-4">
          <span className="font-mono text-[10px] tracking-[0.25em] text-primary/70">01</span>
          <h2 className="font-display text-base font-semibold">照片列表</h2>
          <span className="text-xs text-muted-foreground">
            共 <CountUp value={String(photos.length)} className="font-mono tabular" /> 张
          </span>
          <span className="ml-auto hidden font-mono text-[10px] tracking-widest text-muted-foreground/50 sm:block">
            按排序码陈列
          </span>
        </div>
        {photos.length === 0 ? (
          <CardContent className="flex flex-col items-center gap-3 py-16">
            <Camera className="h-6 w-6 text-muted-foreground/30" aria-hidden="true" />
            <p className="text-sm text-muted-foreground">还没有照片，影像墙从这里开始</p>
            <Link
              href="/admin/photos/new"
              className="underline-accent text-sm text-primary transition-colors hover:text-primary/80"
            >
              添加第一张照片
            </Link>
          </CardContent>
        ) : (
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>预览</TableHead>
                  <TableHead>描述</TableHead>
                  <TableHead>月份</TableHead>
                  <TableHead>排序</TableHead>
                  <TableHead>日期</TableHead>
                  <TableHead className="text-right">操作</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {photos.map((photo, index) => (
                  <TableRow
                    key={photo.id}
                    className="console-row ink-rise"
                    style={{ "--rise-i": index } as React.CSSProperties}
                  >
                    <TableCell>
                      <div className="relative h-12 w-12 overflow-hidden rounded-md border border-border bg-muted">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={photo.src}
                          alt={photo.alt}
                          className="h-full w-full object-cover"
                        />
                      </div>
                    </TableCell>
                    <TableCell className="max-w-[240px] truncate font-medium">
                      {photo.alt}
                    </TableCell>
                    <TableCell className="font-mono text-xs tabular text-muted-foreground">
                      {photo.month ?? <span className="text-muted-foreground/45">—</span>}
                    </TableCell>
                    <TableCell className="font-mono text-xs tabular text-muted-foreground">
                      {photo.sortOrder}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">
                      {formatDate(photo.createdAt)}
                    </TableCell>
                    <TableCell>
                      <PhotoActions id={photo.id} alt={photo.alt} />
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
