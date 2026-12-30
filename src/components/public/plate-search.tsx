"use client";

import { FormEvent, useState } from "react";
import { ArrowRight, Search } from "lucide-react";
import { useRouter } from "next/navigation";

/** 名帖排检行末的静音搜索框：回车或箭头提交，跳 /search?q=…。 */
export function PlateSearch({ basePath }: { basePath: string }) {
  const router = useRouter();
  const [q, setQ] = useState("");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const keyword = q.trim();
    if (!keyword) return;
    router.push(`${basePath}/search?q=${encodeURIComponent(keyword)}`);
  }

  return (
    <form onSubmit={handleSubmit} className="relative">
      <Search
        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden="true"
      />
      <input
        value={q}
        onChange={(event) => setQ(event.target.value)}
        placeholder="搜索本站内容…"
        aria-label="搜索本站内容"
        maxLength={100}
        className="h-10 w-full rounded-md border border-border bg-transparent pl-9 pr-10 text-sm outline-none transition-colors duration-200 placeholder:text-muted-foreground/60 hover:border-foreground/25 focus-visible:border-primary/40 focus-visible:ring-2 focus-visible:ring-primary/25"
      />
      <button
        type="submit"
        aria-label="搜索"
        className="press absolute right-1.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-sm text-muted-foreground transition-colors duration-200 hover:bg-muted hover:text-foreground"
      >
        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </form>
  );
}
