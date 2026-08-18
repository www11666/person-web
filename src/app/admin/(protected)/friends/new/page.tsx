import { FriendForm } from "@/components/admin/friend-form";

export const metadata = { title: "添加友链" };

export default function NewFriendPage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold tracking-tight">添加友链</h1>
      <FriendForm />
    </div>
  );
}
