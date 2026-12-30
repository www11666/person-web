import Link from "next/link";
import { Plus, Wallpaper as WallpaperIcon } from "lucide-react";
import { requireUser } from "@/lib/api";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/utils";
import { WallpaperActions } from "@/components/admin/wallpaper-actions";
import { CountUp } from "@/components/public/count-up";
import { HudPageHeader } from "@/components/admin/hud-page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { Wallpaper } from "@prisma/client";

export const metadata = { title: "壁纸背景" };

/** 分组展示顺序：视频 / GIF / 网页，各管各的；空组不显示 */
const GROUPS: { type: string; title: string; hint: string; addKind?: string }[] = [
  { type: "image", title: "图片壁纸", hint: "JPG / PNG / WebP · 全屏展示", addKind: "image" },
  { type: "video", title: "视频壁纸", hint: "MP4 / WebM · 全屏铺满，可配封面静帧", addKind: "video" },
  { type: "gif", title: "GIF 壁纸", hint: "小尺寸动图 · 前台按原始比例以画片居中展示", addKind: "video" },
  { type: "web", title: "网页壁纸", hint: "含 index.html 的网页 ZIP · 沙箱预览", addKind: "web" },
];

/** 卡片预览：视频/GIF 直接静音循环播放；网页壁纸用沙箱 iframe */
function WallpaperPreview({ type, src, name }: { type: string; src: string; name: string }) {
  if (type === "web") {
    return (
      <iframe
        src={src}
        title={`${name} 预览`}
        loading="lazy"
        sandbox="allow-scripts"
        className="h-full w-full border-0"
      />
    );
  }
  if (type === "gif" || type === "image") {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} alt={`${name} 预览`} className="h-full w-full object-cover" />
    );
  }
  return (
    <video
      src={src}
      autoPlay
      muted
      loop
      playsInline
      preload="metadata"
      className="h-full w-full object-cover"
    />
  );
}

function WallpaperCard({ wallpaper, index }: { wallpaper: Wallpaper; index: number }) {
  return (
    <Card
      className="hud-panel ink-rise relative overflow-hidden"
      style={{ "--rise-i": index } as React.CSSProperties}
    >
      <div className="relative aspect-video bg-muted">
        <WallpaperPreview type={wallpaper.type} src={wallpaper.src} name={wallpaper.name} />
        {wallpaper.enabled && (
          <span className="absolute left-2 top-2">
            <Badge>使用中</Badge>
          </span>
        )}
      </div>
      <CardContent className="flex items-center justify-between gap-2 py-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{wallpaper.name}</p>
          <p className="font-mono text-[11px] tabular text-muted-foreground">
            {formatDate(wallpaper.createdAt)}
          </p>
        </div>
        <WallpaperActions
          id={wallpaper.id}
          name={wallpaper.name}
          enabled={wallpaper.enabled}
        />
      </CardContent>
    </Card>
  );
}

export default async function AdminWallpapersPage() {
  const session = await requireUser();
  if (!session) redirect("/login");

  const userScope = { userId: session.user.id };

  const wallpapers = await prisma.wallpaper.findMany({
    where: userScope,
    orderBy: { createdAt: "desc" },
  });

  const enabledCount = wallpapers.filter((w) => w.enabled).length;

  return (
    <div className="flex flex-col gap-6">
      <HudPageHeader
        code="09"
        title="壁纸背景"
        sub="站点背景墙的片源与轮换"
        actions={
          <Link href="/admin/wallpapers/new">
            <Button className="press">
              <Plus className="h-4 w-4" aria-hidden="true" />
              添加壁纸
            </Button>
          </Link>
        }
      />

      {wallpapers.length === 0 ? (
        <Card className="hud-panel relative">
          <CardContent className="flex flex-col items-center gap-3 py-16">
            <WallpaperIcon className="h-6 w-6 text-muted-foreground/30" aria-hidden="true" />
            <p className="text-sm text-muted-foreground">还没有壁纸，背景墙从这里开始</p>
            <p className="text-xs text-muted-foreground/70">
              支持 JPG、PNG、WebP、GIF、MP4、WebM 和网页 ZIP
            </p>
            <Link
              href="/admin/wallpapers/new"
              className="underline-accent text-sm text-primary transition-colors hover:text-primary/80"
            >
              添加第一张壁纸
            </Link>
          </CardContent>
        </Card>
      ) : (
        <>
          <Card className="hud-panel ink-rise relative">
            <CardContent className="flex flex-wrap items-baseline gap-x-6 gap-y-1 px-5 py-4">
              <span className="flex items-baseline gap-2.5">
                <span className="font-mono text-[10px] tracking-[0.25em] text-primary/70">00</span>
                <span className="font-display text-base font-semibold">馆藏总览</span>
              </span>
              <span className="text-xs text-muted-foreground">
                共 <CountUp value={String(wallpapers.length)} className="font-mono tabular" /> 张
              </span>
              <span className="text-xs text-muted-foreground">
                使用中 <CountUp value={String(enabledCount)} className="font-mono tabular" /> 张
              </span>
            </CardContent>
          </Card>
          {GROUPS.map(({ type, title, hint, addKind }, groupIndex) => {
            const items = wallpapers.filter((w) => w.type === type);
            if (items.length === 0) return null;
            return (
              <section key={type} className="flex flex-col gap-4">
                <div className="flex flex-wrap items-baseline gap-2.5 border-b border-border pb-3">
                  <span className="font-mono text-[10px] tracking-[0.25em] text-primary/70">
                    {String(groupIndex + 1).padStart(2, "0")}
                  </span>
                  <h2 className="font-display text-base font-semibold">{title}</h2>
                  <span className="font-mono text-xs tabular text-muted-foreground">
                    {items.length} 项
                  </span>
                  <span className="ml-auto hidden text-xs text-muted-foreground md:block">
                    {hint}
                  </span>
                  <Link
                    href={addKind ? `/admin/wallpapers/new?kind=${addKind}` : "/admin/wallpapers/new"}
                    className="shrink-0 text-xs text-muted-foreground transition-colors hover:text-primary"
                  >
                    添加
                  </Link>
                </div>
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {items.map((wallpaper, index) => (
                    <WallpaperCard
                      key={wallpaper.id}
                      wallpaper={wallpaper}
                      index={index}
                    />
                  ))}
                </div>
              </section>
            );
          })}
        </>
      )}
    </div>
  );
}
