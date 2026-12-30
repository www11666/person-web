import { WallpaperForm } from "@/components/admin/wallpaper-form";

export const metadata = { title: "添加壁纸" };

/** kind 来自列表页分组「添加」入口（video=视频/GIF 上传通道，web=网页 zip） */
export default async function NewWallpaperPage({
  searchParams: queryParams,
}: {
  searchParams?: Promise<{ kind?: string }>;
}) {
  const searchParams = await queryParams;
  const kind = searchParams?.kind === "web" ? "web" : searchParams?.kind === "image" ? "image" : "video";
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold tracking-tight">添加壁纸</h1>
      <WallpaperForm initialKind={kind} />
    </div>
  );
}
