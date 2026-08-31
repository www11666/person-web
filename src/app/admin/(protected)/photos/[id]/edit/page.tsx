import { notFound } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PhotoForm } from "@/components/admin/photo-form";
import type { PhotoListItem } from "@/types";

export const metadata = { title: "编辑照片" };

export default async function EditPhotoPage({ params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) notFound();

  const photo = await prisma.photo.findFirst({
    where:
      session.user.role === "ADMIN"
        ? { id: params.id }
        : { id: params.id, userId: session.user.id },
  });
  if (!photo) notFound();

  const formPhoto: PhotoListItem = {
    id: photo.id,
    src: photo.src,
    alt: photo.alt,
    caption: photo.caption,
    month: photo.month,
    sortOrder: photo.sortOrder,
    createdAt: photo.createdAt,
  };

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold tracking-tight">编辑照片</h1>
      <PhotoForm photo={formPhoto} />
    </div>
  );
}
