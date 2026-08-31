import { PhotoForm } from "@/components/admin/photo-form";

export const metadata = { title: "添加照片" };

export default function NewPhotoPage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold tracking-tight">添加照片</h1>
      <PhotoForm />
    </div>
  );
}
