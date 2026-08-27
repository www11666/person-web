"use client";

import { FormEvent, useState } from "react";
import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

/** 名帖大卡内的主搜索框：回车或按钮跳 /search?q=…。 */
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
    <form onSubmit={handleSubmit} className="mt-6 flex w-full max-w-md items-center gap-2">
      <div className="relative flex-1">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input
          value={q}
          onChange={(event) => setQ(event.target.value)}
          placeholder="搜索文章、杂谈…"
          aria-label="搜索文章"
          className="h-10 w-full rounded-md border border-border bg-background pl-9 pr-3 text-sm outline-none transition-shadow focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        />
      </div>
      <Button type="submit">搜索</Button>
    </form>
  );
}
