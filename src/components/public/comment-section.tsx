"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatDate } from "@/lib/utils";
import { renderCommentHtml, safeExternalHref } from "@/lib/comment-text";
import type { CommentItem } from "@/types";

/** 评论正文：转义 + 自动链接的轻量 HTML（评论是短文本，不走 react-markdown） */
function CommentBody({ content }: { content: string }) {
  return (
    <div
      className="max-w-prose text-sm leading-relaxed [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-2 [&_a:hover]:opacity-80"
      dangerouslySetInnerHTML={{ __html: renderCommentHtml(content) }}
    />
  );
}

export function CommentSection({ postId }: { postId: string }) {
  const router = useRouter();
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [replyTo, setReplyTo] = useState<string | null>(null);

  const [nickname, setNickname] = useState("");
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [content, setContent] = useState("");

  const load = useCallback(async () => {
    try {
      const response = await fetch(`/api/comments?postId=${postId}`);
      const result = (await response.json()) as { success: boolean; data?: CommentItem[] };
      if (result.success && result.data) setComments(result.data);
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  }, [postId]);

  useEffect(() => {
    load();
  }, [load]);

  async function submit(parentId: string | null) {
    setSubmitting(true);
    setError(null);
    setMessage(null);
    try {
      const response = await fetch("/api/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ postId, parentId, nickname, email, website, content }),
      });
      const result = (await response.json()) as { success: boolean; error?: string | null };
      if (!response.ok || !result.success) {
        setError(result.error ?? "提交失败");
        return;
      }
      setMessage("评论已提交，审核通过后展示");
      setContent("");
      setReplyTo(null);
      router.refresh();
    } catch {
      setError("提交失败，请稍后重试");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="mt-14">
      <h2 className="text-2xl font-bold tracking-tight">评论</h2>

      <form
        onSubmit={(e) => { e.preventDefault(); submit(null); }}
        className="mb-8 mt-6 flex flex-col gap-4 border-b border-border pb-8"
      >
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="nickname">昵称</Label>
            <Input id="nickname" value={nickname} onChange={(e) => setNickname(e.target.value)} required />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="email">邮箱</Label>
            <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="website">网站（可选）</Label>
            <Input id="website" value={website} onChange={(e) => setWebsite(e.target.value)} />
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="content">内容</Label>
          <Textarea id="content" className="min-h-[110px]" value={content} onChange={(e) => setContent(e.target.value)} required />
        </div>
        {error && <p className="text-sm text-destructive">{error}</p>}
        {message && <p className="text-sm text-emerald-600 dark:text-emerald-400">{message}</p>}
        <div className="flex justify-end">
          <Button type="submit" loading={submitting}>提交评论</Button>
        </div>
      </form>

      {loading ? (
        <p className="text-sm text-muted-foreground">加载评论中...</p>
      ) : comments.length === 0 ? (
        <p className="text-sm text-muted-foreground">暂无评论，来抢沙发吧～</p>
      ) : (
        <ul className="divide-y divide-border border-t border-border">
          {comments.map((top) => (
            <li key={top.id} className="py-5">
              <div className="mb-1 flex items-center gap-2 text-sm">
                <span className="font-medium">{top.nickname}</span>
                {top.website && safeExternalHref(top.website) ? (
                  <a href={safeExternalHref(top.website)!} target="_blank" rel="noopener noreferrer" className="font-mono text-xs text-muted-foreground hover:text-primary">网站</a>
                ) : null}
                <span className="tabular font-mono text-xs text-muted-foreground">{formatDate(top.createdAt)}</span>
              </div>
              <CommentBody content={top.content} />
              <button type="button" onClick={() => setReplyTo(top.id)} className="mt-2 font-mono text-xs text-muted-foreground underline-offset-2 hover:text-primary hover:underline">回复</button>

              {replyTo === top.id && (
                <div className="mt-3 flex flex-col gap-2">
                  <Textarea className="min-h-[70px]" placeholder={`回复 @${top.nickname}`} onChange={(e) => setContent(e.target.value)} value={content} />
                  <div className="flex justify-end gap-2">
                    <Button size="sm" variant="outline" onClick={() => setReplyTo(null)}>取消</Button>
                    <Button size="sm" onClick={() => submit(top.id)} disabled={submitting}>发送</Button>
                  </div>
                </div>
              )}

              {top.replies && top.replies.length > 0 && (
                <ul className="mt-3 flex flex-col gap-3 border-l border-border pl-5">
                  {top.replies.map((reply) => (
                    <li key={reply.id}>
                      <div className="flex items-center gap-2 text-sm">
                        <span className="font-medium">{reply.nickname}</span>
                        <span className="tabular font-mono text-xs text-muted-foreground">{formatDate(reply.createdAt)}</span>
                      </div>
                      <CommentBody content={reply.content} />
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
