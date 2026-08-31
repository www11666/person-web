import Link from "next/link";
import { Plus, Wallpaper as WallpaperIcon } from "lucide-react";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/utils";
import { WallpaperActions } from "@/components/admin/wallpaper-actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { Wallpaper } from "@prisma/client";

export const metadata = { title: "壁纸背景" };

/** 分组展示顺序：视频 / GIF / 网页，各管各的；空组不显示 */
const GROUPS: { type: string; title: string; hint: string; addKind?: string }[] = [
  { type: "video", title: "视频壁纸", hint: "MP4 / WebM · 全屏铺满，可配封面静帧", addKind: "video" },
  { type: "gif", title: "GIF 壁纸", hint: "小尺寸动图 · 前台按原始比例以画片居中展示", addKind: "video" },
  { type: "web", title: "网页壁纸", hint: "Wallpaper Engine zip · 沙箱 iframe 运行", addKind: "web" },
];

/** 卡片预览：视频/GIF 直接静音循环播放；网页壁纸用沙箱 iframe */
function WallpaperPreview({ type, src, name }: { type: string; src: string; name: string }) {
  if (type === "web") {
    return (
      <iframe
        src={src}
        title={`${name} 预览`}
        sandbox="allow-scripts"
        className="h-full w-full border-0"
      />
    );
  }
  if (type === "gif") {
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

function WallpaperCard({ wallpaper }: { wallpaper: Wallpaper }) {
  return (
    <Card className="overflow-hidden">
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
          <p className="text-xs text-muted-foreground">{formatDate(wallpaper.createdAt)}</p>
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
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");

  const userScope =
    session.user.role === "ADMIN" ? {} : { userId: session.user.id };

  const wallpapers = await prisma.wallpaper.findMany({
    where: userScope,
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">壁纸背景</h1>
        <Link href="/admin/wallpapers/new">
          <Button>
            <Plus className="h-4 w-4" />
            添加壁纸
          </Button>
        </Link>
      </div>

      {wallpapers.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center text-muted-foreground">
            <WallpaperIcon className="mx-auto mb-3 h-10 w-10 opacity-30" />
            <p>还没有壁纸，点击「添加壁纸」上传 Wallpaper Engine 壁纸</p>
            <p className="mt-1 text-xs">支持视频壁纸（MP4 / WebM）、GIF 壁纸与网页壁纸（zip）</p>
          </CardContent>
        </Card>
      ) : (
        GROUPS.map(({ type, title, hint, addKind }) => {
          const items = wallpapers.filter((w) => w.type === type);
          if (items.length === 0) return null;
          return (
            <section key={type} className="flex flex-col gap-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-3">
                <div className="flex items-baseline gap-2">
                  <h2 className="text-base font-semibold tracking-tight">{title}</h2>
                  <span className="text-xs text-muted-foreground">{items.length} 项</span>
                </div>
                <div className="flex items-baseline gap-3">
                  <span className="text-xs text-muted-foreground">{hint}</span>
                  <Link
                    href={addKind ? `/admin/wallpapers/new?kind=${addKind}` : "/admin/wallpapers/new"}
                    className="inline-flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-foreground"
                  >
                    <Plus className="h-3 w-3" />
                    添加
                  </Link>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {items.map((wallpaper) => (
                  <WallpaperCard key={wallpaper.id} wallpaper={wallpaper} />
                ))}
              </div>
            </section>
          );
        })
      )}
    </div>
  );
}
