"use client";

import { FormEvent, useEffect, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";

export function PostFilterBar({ basePath = "/admin/posts" }: { basePath?: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [keyword, setKeyword] = useState(searchParams.get("search") ?? "");
  const [status, setStatus] = useState(searchParams.get("status") ?? "");
  const [pending, startTransition] = useTransition();
  const canClear = Boolean(keyword || status || searchParams.has("search") || searchParams.has("status"));

  useEffect(() => {
    setKeyword(searchParams.get("search") ?? "");
    setStatus(searchParams.get("status") ?? "");
  }, [searchParams]);

  function applyFilters(nextKeyword: string, nextStatus: string) {
    const params = new URLSearchParams();
    if (nextKeyword.trim()) params.set("search", nextKeyword.trim());
    if (nextStatus) params.set("status", nextStatus);
    const query = params.toString();
    startTransition(() => router.push(query ? `${basePath}?${query}` : basePath));
  }

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    applyFilters(keyword, status);
  }

  return (
    <form
      onSubmit={handleSearch}
      role="search"
      aria-label="筛选内容"
      aria-busy={pending}
      className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card p-3"
    >
      <div className="relative min-w-0 basis-full sm:flex-1">
        <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={keyword}
          type="search"
          aria-label="搜索标题或正文"
          disabled={pending}
          onChange={(event) => setKeyword(event.target.value)}
          placeholder="搜索标题或正文..."
          className="pl-9"
        />
      </div>
      <div className="w-full sm:w-40">
        <Select
          aria-label="发布状态"
          disabled={pending}
          value={status}
          onChange={(event) => {
            setStatus(event.target.value);
            applyFilters(keyword, event.target.value);
          }}
        >
          <option value="">全部状态</option>
          <option value="PUBLISHED">已发布</option>
          <option value="DRAFT">草稿</option>
        </Select>
      </div>
      <Button type="submit" variant="secondary" loading={pending}>
        搜索
      </Button>
      {canClear && (
        <Button type="button" variant="ghost" disabled={pending} onClick={() => {
          setKeyword("");
          setStatus("");
          applyFilters("", "");
        }}>
          清除筛选
        </Button>
      )}
    </form>
  );
}
