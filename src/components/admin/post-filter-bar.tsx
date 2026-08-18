"use client";

import { FormEvent, useEffect, useState } from "react";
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

  useEffect(() => {
    setKeyword(searchParams.get("search") ?? "");
    setStatus(searchParams.get("status") ?? "");
  }, [searchParams]);

  function applyFilters() {
    const params = new URLSearchParams();
    if (keyword.trim()) params.set("search", keyword.trim());
    if (status) params.set("status", status);
    params.set("page", "1");
    const query = params.toString();
    router.push(query ? `${basePath}?${query}` : basePath);
  }

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    applyFilters();
  }

  return (
    <form
      onSubmit={handleSearch}
      className="flex flex-col gap-3 sm:flex-row sm:items-center"
    >
      <div className="relative flex-1">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={keyword}
          onChange={(event) => setKeyword(event.target.value)}
          placeholder="搜索标题或正文..."
          className="pl-9"
        />
      </div>
      <div className="w-full sm:w-40">
        <Select
          value={status}
          onChange={(event) => {
            setStatus(event.target.value);
            const params = new URLSearchParams(searchParams.toString());
            if (event.target.value) params.set("status", event.target.value);
            else params.delete("status");
            params.set("page", "1");
            router.push(`${basePath}?${params.toString()}`);
          }}
        >
          <option value="">全部状态</option>
          <option value="PUBLISHED">已发布</option>
          <option value="DRAFT">草稿</option>
        </Select>
      </div>
      <Button type="submit" variant="secondary">
        搜索
      </Button>
    </form>
  );
}
