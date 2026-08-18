/**
 * 全站路由鉴权：未登录访问任何页面时重定向到登录页。
 * 放行项：登录页、NextAuth 接口、静态资源与 SEO 文件。
 */
import { withAuth } from "next-auth/middleware";

export default withAuth({
  pages: {
    signIn: "/login",
  },
  callbacks: {
    authorized({ req, token }) {
      const path = req.nextUrl.pathname;
      // 后台及后台接口仅限 ADMIN 角色；其余页面已登录即可
      if (path.startsWith("/admin") || path.startsWith("/api/admin")) {
        return token?.role === "ADMIN";
      }
      return Boolean(token);
    },
  },
});

export const config = {
  matcher: [
    "/((?!api/auth|api/register|_next/static|_next/image|favicon\\.ico|robots\\.txt|sitemap\\.xml|rss\\.xml|login|admin/login|register|.*\\.(?:png|jpg|jpeg|gif|svg|webp|ico|css|js|woff2?)$).*)",
  ],
};
