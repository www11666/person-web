import { prisma } from "@/lib/prisma";
import { getSiteUser } from "@/lib/site";

export const dynamic = "force-dynamic";

/** XML 特殊字符转义 */
function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** 将 Markdown 粗略转为纯文本，用于 RSS 摘要 */
function stripMarkdown(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/[*_~>#]+/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export async function GET(_request: Request, { params: routeParams }: { params: Promise<{ username: string }> }) {
  const params = await routeParams;
  const baseUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(
    /\/$/,
    ""
  );

  const user = await getSiteUser(params.username);
  if (!user) {
    return new Response("Not Found", { status: 404 });
  }

  const posts = await prisma.post.findMany({
    where: {
      type: "POST",
      status: "PUBLISHED",
      publishedAt: { lte: new Date() },
      authorId: user.id,
    },
    orderBy: { publishedAt: "desc" },
    take: 20,
    select: {
      title: true,
      slug: true,
      excerpt: true,
      content: true,
      publishedAt: true,
      updatedAt: true,
    },
  });

  const items = posts
    .map((post) => {
      const link = `${baseUrl}/u/${encodeURIComponent(user.username)}/blog/${encodeURIComponent(post.slug)}`;
      const rawDescription = post.excerpt?.trim()
        ? post.excerpt
        : stripMarkdown(post.content);
      const description = rawDescription.slice(0, 500);
      const pubDate = post.publishedAt
        ? post.publishedAt.toUTCString()
        : post.updatedAt.toUTCString();
      return `
  <item>
    <title>${escapeXml(post.title)}</title>
    <link>${escapeXml(link)}</link>
    <guid isPermaLink="true">${escapeXml(link)}</guid>
    <description>${escapeXml(description)}</description>
    <pubDate>${escapeXml(pubDate)}</pubDate>
  </item>`;
    })
    .join("");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(user.name)}</title>
    <link>${escapeXml(`${baseUrl}/u/${user.username}`)}</link>
    <description>${escapeXml(user.bio ?? "")}</description>
    <language>zh-CN</language>
    <lastBuildDate>${escapeXml(new Date().toUTCString())}</lastBuildDate>
    <atom:link href="${escapeXml(`${baseUrl}/u/${user.username}/rss.xml`)}" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "s-maxage=60, stale-while-revalidate",
    },
  });
}
