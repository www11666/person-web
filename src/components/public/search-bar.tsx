"use client";

import { FormEvent, useState } from "react";
import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

export function SearchBar({ username }: { username: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [keyword, setKeyword] = useState("");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const q = keyword.trim();
    if (!q) return;
    router.push(`/u/${username}/search?q=${encodeURIComponent(q)}`);
    setOpen(false);
    setKeyword("");
  }

  if (!open) {
    return (
      <Button
        variant="ghost"
        size="icon"
        aria-label="搜索"
        onClick={() => setOpen(true)}
      >
        <Search className="h-5 w-5" />
      </Button>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex items-center gap-1 rounded-md border border-border bg-background px-2"
    >
      <Search className="h-4 w-4 text-muted-foreground" />
      <input
        autoFocus
        value={keyword}
        onChange={(event) => setKeyword(event.target.value)}
        onBlur={() => {
          if (!keyword.trim()) setOpen(false);
        }}
        placeholder="搜索本站内容…"
        aria-label="搜索本站内容"
        maxLength={100}
        className="h-8 w-32 bg-transparent text-sm outline-none sm:w-44"
      />
    </form>
  );
}
