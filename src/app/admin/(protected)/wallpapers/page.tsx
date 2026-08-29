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

export const metadata = { title: "壁纸背景" };

/** 卡片预览：视频直接静音循环播放；网页壁纸用沙箱 iframe */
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
            <p className="mt-1 text-xs">支持视频壁纸（MP4 / WebM）与网页壁纸（zip）</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {wallpapers.map((wallpaper) => (
            <Card key={wallpaper.id} className="overflow-hidden">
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
                  <p className="text-xs text-muted-foreground">
                    {wallpaper.type === "web" ? "网页壁纸" : "视频壁纸"} · {formatDate(wallpaper.createdAt)}
                  </p>
                </div>
                <WallpaperActions
                  id={wallpaper.id}
                  name={wallpaper.name}
                  enabled={wallpaper.enabled}
                />
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
