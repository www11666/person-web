import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getSiteUser } from "@/lib/site";
import { searchSite } from "@/lib/site-search";
import { formatDateShort } from "@/lib/utils";
import { searchQuerySchema } from "@/lib/validators";
import { SearchForm } from "@/components/public/search-form";
import { PageHeader } from "@/components/public/page-header";
import { EmptyState } from "@/components/ui/empty-state";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "搜索",
  description: "搜索本站文章、杂谈、说说与项目",
  robots: { index: false, follow: true },
};

const kindLabels = { POST: "文章", ESSAY: "杂谈", NOTE: "说说", PROJECT: "项目" };

export default async function SearchPage({
  params: routeParams, searchParams: queryParams,
}: {
  params: Promise<{ username: string }>;
  searchParams: Promise<{ q?: string }>;
}) {
  const params = await routeParams;
  const searchParams = await queryParams;
  const user = await getSiteUser(params.username);
  if (!user) notFound();

  const query = typeof searchParams.q === "string" ? searchParams.q : "";
  const parsed = searchQuerySchema.safeParse({ q: query });
  const keyword = parsed.success ? parsed.data.q : "";
  const results = keyword ? (await searchSite(user, keyword)).results : [];

  return (
    <div className="flex flex-col gap-10">
      <PageHeader title="搜索" description="检索本站的文章、杂谈、说说与项目" />
      <SearchForm defaultValue={query} username={user.username} />
      {!parsed.success ? (
        <EmptyState title={parsed.error.issues[0].message} />
      ) : results.length === 0 ? (
        <EmptyState title={`未找到与「${keyword}」相关的内容`} description="换个关键词试试" />
      ) : (
        <section>
          <p className="mb-4 text-sm text-muted-foreground">
            与「{keyword}」相关的内容 · {results.length} 条
          </p>
          <ul className="divide-y divide-border border-y border-border">
            {results.map((result) => (
              <li key={`${result.kind}-${result.id}`}>
                <Link href={result.href} className="group block space-y-2 py-5">
                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    <span>{kindLabels[result.kind]}</span>
                    <time dateTime={result.date.toISOString()}>{formatDateShort(result.date)}</time>
                  </div>
                  <h2 className="break-words font-display text-xl font-semibold group-hover:text-primary">{result.title}</h2>
                  <p className="break-words text-sm leading-relaxed text-muted-foreground">{result.snippet}</p>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
