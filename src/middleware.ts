import { withAuth, type NextRequestWithAuth } from "next-auth/middleware";
import type { NextFetchEvent } from "next/server";
import { NextResponse } from "next/server";

// 网页壁纸是第三方任意 JS：直接访问其文件也要被浏览器沙箱隔离（绕过 iframe 的兜底）。
const authMiddleware = withAuth({
  pages: {
    signIn: "/login",
  },
  callbacks: {
    authorized({ req, token }) {
      const path = req.nextUrl.pathname;
      // 后台及后台接口：登录即可；用户管理与全局设置仅 ADMIN
      if (path.startsWith("/api/admin/users") || path.startsWith("/api/admin/settings")) {
        return token?.role === "ADMIN";
      }
      if (path.startsWith("/admin") || path.startsWith("/api/admin")) {
        return Boolean(token);
      }
      // 前台（/、/u/*、/login、/register、静态资源、上传文件等）公开
      return true;
    },
  },
});

export default async function middleware(req: NextRequestWithAuth, event: NextFetchEvent) {
  const res = await authMiddleware(req, event);
  if (!res) return NextResponse.next();
  const path = req.nextUrl.pathname;
  if (path.startsWith("/uploads/")) {
    res.headers.set("X-Content-Type-Options", "nosniff");
    if (path.includes("/wallpapers/")) {
      res.headers.set("Content-Security-Policy", "sandbox allow-scripts");
    }
  }
  return res;
}

export const config = {
  matcher: [
    // 注意：uploads 不再排除——壁纸 HTML 需要 CSP sandbox 响应头；
    // 常规图片/字体扩展名仍跳过以减负（壁纸 index.html 不在排除名单里）
    "/((?!api/auth|api/register|_next/static|_next/image|favicon\\.ico|robots\\.txt|sitemap\\.xml|login|admin/login|register|.*\\.(?:png|jpg|jpeg|gif|svg|webp|ico|css|js|woff2?)$).*)",
  ],
};
