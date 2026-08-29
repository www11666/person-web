import { WallpaperForm } from "@/components/admin/wallpaper-form";

export const metadata = { title: "添加壁纸" };

export default function NewWallpaperPage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold tracking-tight">添加壁纸</h1>
      <WallpaperForm />
    </div>
  );
}
