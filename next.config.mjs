/** @type {import('next').NextConfig} */
const nextConfig = {
  outputFileTracingRoot: process.cwd(),
  experimental: { cpus: 2 },
  distDir: process.env.LOCAL_NEXT_DIST_DIR || ".next",
  poweredByHeader: false,
  async headers() {
    const privateHeaders = [{ key: "Cache-Control", value: "private, no-store" }];
    return [
      { source: "/:path*", headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      ] },
      ...["/admin/:path*", "/api/admin/:path*", "/login"].map(source => ({
        source, headers: [...privateHeaders,
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'" },
        ],
      })),
    ];
  },
  images: {
    // 封面图/头像既可能是本机 /uploads 下的本地文件，也可能是指向外部的 https 地址；
    // 放行任意 https 域名以便 next/image 能优化外部图片（个人博客，作者自行填写）。
    remotePatterns: [{ protocol: "https", hostname: "**" }],
  },

};

export default nextConfig;
