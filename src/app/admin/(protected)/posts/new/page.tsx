import { prisma } from "@/lib/prisma";
import { PostForm } from "@/components/admin/post-form";

export const metadata = {
  title: "新建文章",
};

export default async function NewPostPage() {
  const [categories, tags] = await Promise.all([
    prisma.category.findMany({
      orderBy: { createdAt: "asc" },
      select: { id: true, name: true, slug: true },
    }),
    prisma.tag.findMany({
      orderBy: { createdAt: "asc" },
      select: { id: true, name: true, slug: true },
    }),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold tracking-tight">新建文章</h1>
      <PostForm categories={categories} tags={tags} type="POST" />
    </div>
  );
}
