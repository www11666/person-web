import { SettingsForm } from "@/components/admin/settings-form";
import { PasswordForm } from "@/components/admin/password-form";

export const metadata = {
  title: "站点设置",
};

export default function AdminSettingsPage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold tracking-tight">站点设置</h1>
      <SettingsForm />
      <PasswordForm />
    </div>
  );
}
