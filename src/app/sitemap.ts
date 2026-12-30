import type { MetadataRoute } from "next";
import { siteOwnerUsername } from "@/lib/site-owner";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(
    /\/$/,
    ""
  );
  const now = new Date();

  const username = siteOwnerUsername();
  const users = await prisma.user.findMany({
    where: { username },
    select: { username: true },
  });

  const sitePages = users.flatMap((user) => [
    {
      url: `${baseUrl}/u/${user.username}`,
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    },
    {
      url: `${baseUrl}/u/${user.username}/archive`,
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: 0.6,
    },
  ]);

  const posts = await prisma.post.findMany({
    where: { author: { username }, status: "PUBLISHED", publishedAt: { lte: now } },
    orderBy: { publishedAt: "desc" },
    select: {
      slug: true,
      type: true,
      updatedAt: true,
      author: { select: { username: true } },
    },
  });

  const postPages = posts.map((post) => ({
    url: `${baseUrl}/u/${post.author.username}/${post.type === "ESSAY" ? "essay" : "blog"}/${encodeURIComponent(post.slug)}`,
    lastModified: post.updatedAt,
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));

  return [...sitePages, ...postPages];
}
