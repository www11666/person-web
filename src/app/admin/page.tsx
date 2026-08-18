import { redirect } from "next/navigation";

/** /admin 根地址：已登录时跳转到仪表盘（未登录由 middleware 重定向到登录页） */
export default function AdminIndexPage() {
  redirect("/admin/dashboard");
}
