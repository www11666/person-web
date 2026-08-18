"use client";

import { useEffect, useState } from "react";
import { Heart } from "lucide-react";
import { cn } from "@/lib/utils";

const STORAGE_KEY = "note_liked_ids";

export function NoteLikeButton({ noteId, initialLikes }: { noteId: string; initialLikes: number }) {
  const [liked, setLiked] = useState(false);
  const [likes, setLikes] = useState(initialLikes);

  // 挂载后从 localStorage 恢复已点赞状态（避免 SSR 水合不一致）
  useEffect(() => {
    try {
      const ids = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]") as string[];
      if (ids.includes(noteId)) setLiked(true);
    } catch {
      /* ignore */
    }
  }, [noteId]);

  async function toggleLike() {
    if (liked) return;
    setLiked(true);
    setLikes((v) => v + 1);
    try {
      const response = await fetch(`/api/note/${noteId}/like`, { method: "POST" });
      const result = (await response.json()) as { success: boolean; data?: { likes: number } };
      if (result.success && result.data) setLikes(result.data.likes);
      try {
        const ids = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]") as string[];
        if (!ids.includes(noteId)) localStorage.setItem(STORAGE_KEY, JSON.stringify([...ids, noteId]));
      } catch {
        /* ignore */
      }
    } catch {
      /* 点赞失败时静默，保持本地状态 */
    }
  }

  return (
    <button
      type="button"
      onClick={toggleLike}
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-3 py-1 text-sm transition-colors",
        liked ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:border-primary/50"
      )}
    >
      <Heart className={cn("h-4 w-4", liked && "fill-current")} />
      {likes}
    </button>
  );
}
