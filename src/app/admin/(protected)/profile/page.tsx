import { ProfileForm } from "@/components/admin/profile-form";

export const metadata = { title: "个人资料" };

export default function ProfilePage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold tracking-tight">个人资料</h1>
      <ProfileForm />
    </div>
  );
}
