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
      // 全站登录墙：后台与前台（/、/u/*、uploads 等）未登录一律跳 /login；
      // /login、/register、/api/captcha 等登录链路自身在 matcher 里豁免
      return Boolean(token);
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
    } else if (path.endsWith(".svg")) {
      // 上传的 SVG 单独打开时是可执行脚本的文档；上传前的正则清洗只是兜底，
      // 这里用无 allow-* 的 CSP sandbox 硬隔离（经 <img> 引用不受影响）
      res.headers.set("Content-Security-Policy", "sandbox");
    }
  }
  return res;
}

export const config = {
  matcher: [
    // 注意：uploads 不再排除——壁纸 HTML 需要 CSP sandbox、上传 SVG 需要硬沙箱、
    // 其余上传文件补 nosniff，因此 uploads 下的静态扩展名也不豁免；
    // 非 uploads 的常规图片/字体扩展名仍跳过以减负（壁纸 index.html 不在排除名单里）；
    // RSS 任意层级豁免（feed reader 无会话，/rss.xml 还会经 redirect 落到 /u/*/rss.xml）；
    // __dark.html 是无头截图用的 localStorage 跳板页，需匿名可达
    "/((?!api/auth|api/register|api/captcha|_next/static|_next/image|favicon\\.ico|robots\\.txt|sitemap\\.xml|.*rss\\.xml$|__dark\\.html|login|register|(?!uploads/).*\\.(?:png|jpg|jpeg|gif|svg|webp|ico|css|js|woff2?)$).*)",
  ],
};
