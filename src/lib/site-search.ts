import { prisma } from "@/lib/prisma";
import { PERSON_WEB_TITLE, projectDetails } from "@/lib/person-web-project";
import { formatDateShort } from "@/lib/utils";

type SearchKind = "POST" | "ESSAY" | "NOTE" | "PROJECT";

export interface SiteSearchResult {
  id: string;
  kind: SearchKind;
  title: string;
  snippet: string;
  href: string;
  date: Date;
}

/** Prefer the matching passage even when the item has a separate introduction. */
function snippet(keyword: string, ...fields: (string | null)[]) {
  const texts = fields.filter((field): field is string => !!field?.trim());
  const needle = keyword.toLowerCase();
  const text = texts.find((field) => field.toLowerCase().includes(needle)) ?? texts[0] ?? "";
  const index = text.toLowerCase().indexOf(needle);
  const start = Math.max(0, index - 32);
  const end = start + 160;
  return (start ? "…" : "") + text.slice(start, end).replace(/\s+/g, " ").trim() + (end < text.length ? "…" : "");
}

export async function searchSite(owner: { id: string; username: string }, keyword: string) {
  const base = `/u/${encodeURIComponent(owner.username)}`;
  const postgres = /^postgres(?:ql)?:/.test(process.env.DATABASE_URL ?? "");
  const filter = { contains: keyword, ...(postgres ? { mode: "insensitive" as const } : {}) };
  const defaultDetails = projectDetails(owner.username, { title: PERSON_WEB_TITLE, details: "" });
  const matchDefaultDetails = defaultDetails.toLowerCase().includes(keyword.toLowerCase());
  const findPosts = (type: "POST" | "ESSAY") => prisma.post.findMany({
    where: {
      authorId: owner.id, status: "PUBLISHED", publishedAt: { lte: new Date() }, type,
      OR: [{ title: filter }, { excerpt: filter }, { content: filter }],
    },
    select: {
      id: true, title: true, slug: true, excerpt: true, content: true, publishedAt: true,
      coverImage: true, views: true,
      category: { select: { name: true, slug: true } },
      tags: { select: { tag: { select: { name: true, slug: true } } } },
    },
    orderBy: [{ publishedAt: "desc" }, { id: "asc" }],
    take: 50,
  });
  const [articles, essays, notes, projects] = await Promise.all([
    findPosts("POST"),
    findPosts("ESSAY"),
    prisma.note.findMany({
      where: { userId: owner.id, OR: [{ content: filter }, { mood: filter }] },
      select: { id: true, content: true, mood: true, createdAt: true },
      orderBy: [{ createdAt: "desc" }, { id: "asc" }], take: 50,
    }),
    prisma.project.findMany({
      where: {
        userId: owner.id,
        OR: [
          { title: filter }, { description: filter }, { details: filter },
          ...(matchDefaultDetails ? [{ title: PERSON_WEB_TITLE, details: "" }] : []),
        ],
      },
      select: { id: true, title: true, description: true, details: true, updatedAt: true },
      orderBy: [{ updatedAt: "desc" }, { id: "asc" }], take: 50,
    }),
  ]);

  const postResults = (rows: typeof articles, kind: "POST" | "ESSAY") => rows.map((row) => ({
    id: row.id, title: row.title, kind, date: row.publishedAt!,
    href: `${base}/${kind === "POST" ? "blog" : "essay"}/${encodeURIComponent(row.slug)}`,
    snippet: snippet(keyword, row.excerpt, row.content),
  }));
  const results: SiteSearchResult[] = [
    ...postResults(articles, "POST"), ...postResults(essays, "ESSAY"),
    ...notes.map((row) => ({
      id: row.id, kind: "NOTE" as const, title: row.mood || `${formatDateShort(row.createdAt)} 的说说`,
      href: `${base}/note#note-${encodeURIComponent(row.id)}`, date: row.createdAt,
      snippet: snippet(keyword, row.content),
    })),
    ...projects.map((row) => ({
      id: row.id, kind: "PROJECT" as const, title: row.title, date: row.updatedAt,
      href: `${base}/project/${encodeURIComponent(row.id)}`,
      snippet: snippet(keyword, row.description, projectDetails(owner.username, row)),
    })),
  ];
  results.sort((a, b) => b.date.getTime() - a.date.getTime());
  // Keep the original article-only collection available to existing API clients.
  const posts = articles.map(({ id, title, slug, excerpt, publishedAt, coverImage, views, category, tags }) => ({
    id, title, slug, excerpt, publishedAt, coverImage, views, category, tags,
  }));
  return { keyword, total: results.length, results, posts };
}
