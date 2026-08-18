import { withAuth } from "next-auth/middleware";

export default withAuth({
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
      // 前台（/、/u/*、/login、/register、静态资源等）公开
      return true;
    },
  },
});

export const config = {
  matcher: [
    "/((?!api/auth|api/register|_next/static|_next/image|favicon\\.ico|robots\\.txt|sitemap\\.xml|login|admin/login|register|uploads/|.*\\.(?:png|jpg|jpeg|gif|svg|webp|ico|css|js|woff2?)$).*)",
  ],
};
