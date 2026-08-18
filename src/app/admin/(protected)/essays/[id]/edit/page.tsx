import { notFound } from "next/navigation";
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
  const [post, categories, tags] = await Promise.all([
    prisma.post.findFirst({
      where: { id: params.id, type: "ESSAY" },
      include: { tags: { select: { tagId: true } } },
    }),
    prisma.category.findMany({
      orderBy: { createdAt: "asc" },
      select: { id: true, name: true, slug: true },
    }),
    prisma.tag.findMany({
      orderBy: { createdAt: "asc" },
      select: { id: true, name: true, slug: true },
    }),
  ]);

  if (!post) notFound();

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
