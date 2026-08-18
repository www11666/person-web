import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { FriendForm } from "@/components/admin/friend-form";
import type { FriendListItem } from "@/types";

export const metadata = { title: "编辑友链" };

export default async function EditFriendPage({ params }: { params: { id: string } }) {
  const friend = await prisma.friend.findUnique({ where: { id: params.id } });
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
