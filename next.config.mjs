/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    // 封面图/头像既可能是本机 /uploads 下的本地文件，也可能是指向外部的 https 地址；
    // 放行任意 https 域名以便 next/image 能优化外部图片（个人博客，作者自行填写）。
    remotePatterns: [{ protocol: "https", hostname: "**" }],
  },
};

export default nextConfig;
