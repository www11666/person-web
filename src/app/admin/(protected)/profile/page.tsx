import { HudPageHeader } from "@/components/admin/hud-page-header";
import { ProfileForm } from "@/components/admin/profile-form";

export const metadata = { title: "个人资料" };

export default function ProfilePage() {
  return (
    <div className="flex flex-col gap-6">
      <HudPageHeader code="14" title="个人资料" sub="昵称、头像与登录凭据" />
      <ProfileForm />
    </div>
  );
}
