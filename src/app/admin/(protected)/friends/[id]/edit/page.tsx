import { notFound } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { FriendForm } from "@/components/admin/friend-form";
import type { FriendListItem } from "@/types";

export const metadata = { title: "编辑友链" };

export default async function EditFriendPage({ params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) notFound();

  // 归属校验：USER 只能编辑自己的友链，ADMIN 可编辑任意友链
  const friend = await prisma.friend.findFirst({
    where:
      session.user.role === "ADMIN"
        ? { id: params.id }
        : { id: params.id, userId: session.user.id },
  });
  if (!friend) notFound();

  const formFriend: FriendListItem = {
    ...friend,
    avatar: friend.avatar,
    description: friend.description,
  };
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold tracking-tight">编辑友链</h1>
      <FriendForm friend={formFriend} />
    </div>
  );
}
