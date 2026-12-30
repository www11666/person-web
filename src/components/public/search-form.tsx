"use client";

import { FormEvent, useEffect, useState } from "react";
import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function SearchForm({ defaultValue = "", username }: { defaultValue?: string; username: string }) {
  const router = useRouter();
  const [keyword, setKeyword] = useState(defaultValue);

  // 同路由切换关键词时同步输入框（如从 /u/[username]/search?q=a 跳到 ?q=b）
  useEffect(() => {
    setKeyword(defaultValue);
  }, [defaultValue]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const q = keyword.trim();
    if (!q) return;
    router.push(`/u/${username}/search?q=${encodeURIComponent(q)}`);
  }

  return (
    <form onSubmit={handleSubmit} className="flex w-full gap-2">
      <div className="relative flex-1">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={keyword}
          onChange={(event) => setKeyword(event.target.value)}
          placeholder="输入关键词…"
          aria-label="搜索本站内容"
          maxLength={100}
          className="pl-9"
        />
      </div>
      <Button type="submit">搜索</Button>
    </form>
  );
}
