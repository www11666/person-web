import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AdminShell } from "@/components/admin/admin-shell";

export const metadata = { title: "个人网站管理后台" };

export default async function ProtectedAdminLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");
  // 头像在个人资料里维护，session 不携带，这里直查一次
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { avatar: true },
  });
  return (
    <AdminShell
      userName={session.user.name ?? session.user.username}
      isAdmin={session.user.role === "ADMIN"}
      username={session.user.username ?? ""}
      userAvatar={user?.avatar ?? null}
    >
      {children}
    </AdminShell>
  );
}
