import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

export const dynamic = "force-dynamic";

// 门户目录已下线：/ 不再是「博主们」列表，登录用户一律 307 到自己的站点。
// 匿名请求在 middleware 登录墙已拦；这里兜底旧格式会话（无 username）回登录页刷新 token
export default async function HomeRedirect() {
  const session = await getServerSession(authOptions);
  const username = session?.user.username;
  if (!username) redirect("/login");
  redirect(`/u/${username}`);
}
