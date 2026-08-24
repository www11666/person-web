import { notFound } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PostForm } from "@/components/admin/post-form";

export const metadata = {
  title: "新建杂谈",
};

export default async function NewEssayPage() {
  const session = await getServerSession(authOptions);
  if (!session) notFound();

  // 分类 / 标签下拉框归属当前用户（新杂谈的作者即当前用户）
  const [categories, tags] = await Promise.all([
    prisma.category.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: "asc" },
      select: { id: true, name: true, slug: true },
    }),
    prisma.tag.findMany({
      where: { userId: session.user.id },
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
