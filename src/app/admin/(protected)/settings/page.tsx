import { HudPageHeader } from "@/components/admin/hud-page-header";
import { SettingsForm } from "@/components/admin/settings-form";
import { PasswordForm } from "@/components/admin/password-form";

export const metadata = {
  title: "站点设置",
};

export default function AdminSettingsPage() {
  return (
    <div className="flex flex-col gap-6">
      <HudPageHeader code="16" title="站点设置" sub="站点档案与安全凭据" />
      <SettingsForm />
      <PasswordForm />
    </div>
  );
}
