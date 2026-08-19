import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { TagManager } from "@/components/admin/tag-manager";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = {
  title: "标签管理",
};

export default async function AdminTagsPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");

  const userScope =
    session.user.role === "ADMIN" ? {} : { userId: session.user.id };

  const tags = await prisma.tag.findMany({
    where: { ...userScope },
    orderBy: { createdAt: "asc" },
    include: { _count: { select: { posts: true } } },
  });

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold tracking-tight">标签管理</h1>
      <Card>
        <CardHeader>
          <CardTitle>全部标签</CardTitle>
        </CardHeader>
        <CardContent>
          <TagManager tags={tags} />
        </CardContent>
      </Card>
    </div>
  );
}
