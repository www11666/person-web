import { notFound } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PostForm, type PostFormData } from "@/components/admin/post-form";
import type { PostStatus, PostType } from "@/types";

export const metadata = {
  title: "编辑杂谈",
};

export default async function EditEssayPage({
  params,
}: {
  params: { id: string };
}) {
  const session = await getServerSession(authOptions);
  if (!session) notFound();

  // 归属校验：USER 只能编辑自己的杂谈，ADMIN 可编辑任意杂谈
  const post = await prisma.post.findFirst({
    where:
      session.user.role === "ADMIN"
        ? { id: params.id, type: "ESSAY" }
        : { id: params.id, authorId: session.user.id, type: "ESSAY" },
    include: { tags: { select: { tagId: true } } },
  });
  if (!post) notFound();

  // 分类 / 标签下拉框按文章作者归属，保证 ADMIN 编辑他人文章时展示该作者的分类 / 标签
  const [categories, tags] = await Promise.all([
    prisma.category.findMany({
      where: { userId: post.authorId },
      orderBy: { createdAt: "asc" },
      select: { id: true, name: true, slug: true },
    }),
    prisma.tag.findMany({
      where: { userId: post.authorId },
      orderBy: { createdAt: "asc" },
      select: { id: true, name: true, slug: true },
    }),
  ]);

  const formPost: PostFormData = {
    id: post.id,
    title: post.title,
    slug: post.slug,
    excerpt: post.excerpt,
    content: post.content,
    coverImage: post.coverImage,
    status: post.status as PostStatus,
    type: post.type as PostType,
    categoryId: post.categoryId,
    publishedAt: post.publishedAt?.toISOString() ?? null,
    tagIds: post.tags.map(({ tagId }) => tagId),
  };

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold tracking-tight">编辑杂谈</h1>
      <PostForm categories={categories} tags={tags} post={formPost} type="ESSAY" />
    </div>
  );
}
