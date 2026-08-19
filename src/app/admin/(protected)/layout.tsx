import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { AdminShell } from "@/components/admin/admin-shell";

export const metadata = { title: "管理后台" };

export default async function ProtectedAdminLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");
  return (
    <AdminShell
      userName={session.user.name ?? session.user.username}
      isAdmin={session.user.role === "ADMIN"}
      username={session.user.username ?? ""}
    >
      {children}
    </AdminShell>
  );
}
