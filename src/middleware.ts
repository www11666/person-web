import { withAuth, type NextAuthMiddlewareOptions, type NextRequestWithAuth } from "next-auth/middleware";
import type { NextFetchEvent } from "next/server";
import { NextResponse } from "next/server";
import { isSiteOwner, siteOwnerUsername } from "@/lib/site-owner";

// 网页壁纸是第三方任意 JS：直接访问其文件也要被浏览器沙箱隔离（绕过 iframe 的兜底）。
const authOptions: NextAuthMiddlewareOptions = {
  callbacks: {
    authorized({ req, token }) {
      const path = req.nextUrl.pathname;
      // API handlers check the current database-backed owner session and return JSON errors.
      if (path.startsWith("/api/admin/")) return true;
      if (path === "/admin/login") return true;
      if (/^\/share\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\/?$/i.test(path)) return true;
      // uploads 光栅图放行匿名：next/image 优化器回源不转发 cookie，挡墙会令
      // 回源 307→登录页→优化器报「not a valid image」，照片全部碎图。
      // 放行仅指图片内容可取，nosniff 仍由下方中间件下发；SVG/壁纸等照旧在墙内
      if (/^\/uploads\/.+\.(?:png|jpe?g|webp|gif|avif|ico)$/i.test(path)) {
        return true;
      }
      return Boolean(token?.id) && isSiteOwner(token);
    },
  },
};

const siteAuth = withAuth({ ...authOptions, pages: { signIn: "/login" } });

export default async function middleware(req: NextRequestWithAuth, event: NextFetchEvent) {
  // withAuth 对放行请求（含匿名光栅图与已登录用户）一律返回 undefined，
  // 须归一为 NextResponse.next()，否则下方安全头只会挂在 307 跳转上，
  // 从未落到真正出文件的响应（SVG sandbox / nosniff 因此失效）。
  const path = req.nextUrl.pathname;
  if (/^\/(?:archive|search|about|project|note|friend|music|rss\.xml|(?:blog|essay|category|tag)\/[^/]+)$/.test(path)) {
    const target = req.nextUrl.clone();
    target.pathname = "/u/" + encodeURIComponent(siteOwnerUsername()) + path;
    return NextResponse.redirect(target);
  }
  if (path.startsWith("/api/admin/") && !["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    const origin = req.headers.get("origin");
    const site = req.headers.get("sec-fetch-site");
    const expected = process.env.NEXTAUTH_URL ? new URL(process.env.NEXTAUTH_URL).origin : req.nextUrl.origin;
    const localOrigin = process.env.NODE_ENV === "development" && origin === req.nextUrl.origin;
    if (site === "cross-site" || (origin ? origin !== expected && !localOrigin : site !== "same-origin")) {
      return NextResponse.json({ success: false, error: "请从本站后台提交操作" }, { status: 403 });
    }
  }
  const res = (await siteAuth(req, event)) ?? NextResponse.next();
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
    "/api/admin/:path*",
    "/rss.xml",
    // 注意：uploads 不再排除——壁纸 HTML 需要 CSP sandbox、上传 SVG 需要硬沙箱、
    // 其余上传文件补 nosniff，因此 uploads 下的静态扩展名也不豁免；
    // 非 uploads 的常规图片/字体扩展名仍跳过以减负（壁纸 index.html 不在排除名单里）；
    // RSS 任意层级豁免（feed reader 无会话，/rss.xml 还会经 redirect 落到 /u/*/rss.xml）；
    // __dark.html 是无头截图用的 localStorage 跳板页，需匿名可达
    "/((?!api/auth|api/register|api/captcha|_next/static|_next/image|favicon\\.ico|robots\\.txt|sitemap\\.xml|.*rss\\.xml$|__dark\\.html|login|register|(?!uploads/).*\\.(?:png|jpg|jpeg|gif|svg|webp|ico|css|js|woff2?)$).*)",
  ],
};
