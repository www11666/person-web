import { prisma } from "@/lib/prisma";
import { PostForm } from "@/components/admin/post-form";

export const metadata = {
  title: "新建杂谈",
};

export default async function NewEssayPage() {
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
      <h1 className="text-2xl font-bold tracking-tight">新建杂谈</h1>
      <PostForm categories={categories} tags={tags} type="ESSAY" />
    </div>
  );
}
