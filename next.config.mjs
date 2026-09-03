/** @type {import('next').NextConfig} */
const nextConfig = {
  api: {
    bodySizeLimit: "1mb",
  },
  images: {
    // 封面图/头像既可能是本机 /uploads 下的本地文件，也可能是指向外部的 https 地址；
    // 放行任意 https 域名以便 next/image 能优化外部图片（个人博客，作者自行填写）。
    remotePatterns: [{ protocol: "https", hostname: "**" }],
  },
  async redirects() {
    return [
      { source: "/blog/:slug", destination: "/u/admin/blog/:slug", permanent: true },
      { source: "/essay/:slug", destination: "/u/admin/essay/:slug", permanent: true },
      { source: "/category/:slug", destination: "/u/admin/category/:slug", permanent: true },
      { source: "/tag/:slug", destination: "/u/admin/tag/:slug", permanent: true },
      { source: "/archive", destination: "/u/admin/archive", permanent: true },
      { source: "/search", destination: "/u/admin/search", permanent: true },
      { source: "/about", destination: "/u/admin/about", permanent: true },
      { source: "/project", destination: "/u/admin/project", permanent: true },
      { source: "/note", destination: "/u/admin/note", permanent: true },
      { source: "/friend", destination: "/u/admin/friend", permanent: true },
      { source: "/music", destination: "/u/admin/music", permanent: true },
      { source: "/rss.xml", destination: "/u/admin/rss.xml", permanent: true },
    ];
  },
};

export default nextConfig;
