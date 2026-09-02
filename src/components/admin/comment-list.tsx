"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Select } from "@/components/ui/select";

interface AdminComment {
  id: string;
  nickname: string;
  content: string;
  website: string | null;
  isApproved: boolean;
  createdAt: string;
  post: { title: string; slug: string };
}

/** 评论状态筛选栏（全部 / 待审核 / 已通过） */
export function CommentFilterBar({ basePath = "/admin/comments" }: { basePath?: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [status, setStatus] = useState(searchParams.get("status") ?? "all");

  function changeStatus(value: string) {
    setStatus(value);
    const params = new URLSearchParams(searchParams.toString());
    if (value === "all") params.delete("status");
    else params.set("status", value);
    params.set("page", "1");
    router.push(`${basePath}?${params.toString()}`);
  }

  return (
    <div className="w-full sm:w-44">
      <Select value={status} onChange={(event) => changeStatus(event.target.value)}>
        <option value="all">全部状态</option>
        <option value="unapproved">待审核</option>
        <option value="approved">已通过</option>
      </Select>
    </div>
  );
}

export function CommentList({ comments }: { comments: AdminComment[] }) {
  const router = useRouter();
  const [replying, setReplying] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [deleting, setDeleting] = useState<string | null>(null);

  async function approve(id: string) {
    await fetch(`/api/admin/comments/${id}`, { method: "PUT" });
    router.refresh();
  }

  async function del(id: string) {
    await fetch(`/api/admin/comments/${id}`, { method: "DELETE" });
    setDeleting(null);
    router.refresh();
  }

  async function reply(id: string) {
    if (!replyText.trim()) return;
    await fetch(`/api/admin/comments/${id}/reply`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: replyText }),
    });
    setReplying(null);
    setReplyText("");
    router.refresh();
  }

  return (
    <ul className="flex flex-col gap-3">
      {comments.map((c, index) => (
        <li
          key={c.id}
          className="ink-rise rounded-lg border border-border p-4 transition-colors duration-300 hover:border-primary/30"
          style={{ "--rise-i": index } as React.CSSProperties}
        >
          <div className="mb-1 flex flex-wrap items-center gap-2 text-sm">
            <span className="font-medium">{c.nickname}</span>
            <Badge variant={c.isApproved ? "success" : "secondary"}>
              {c.isApproved ? "已通过" : "待审核"}
            </Badge>
            <span className="text-muted-foreground">评论于《{c.post.title}》</span>
          </div>
          <p className="mb-3 whitespace-pre-wrap text-sm">{c.content}</p>
          <div className="flex flex-wrap items-center gap-2">
            {!c.isApproved && (
              <Button size="sm" onClick={() => approve(c.id)}>通过</Button>
            )}
            <Button size="sm" variant="outline" onClick={() => setReplying(c.id)}>回复</Button>
            <Button size="sm" variant="ghost" className="text-destructive" onClick={() => setDeleting(c.id)}>
              删除
            </Button>
          </div>
          {replying === c.id && (
            <div className="mt-3 flex gap-2">
              <input
                className="flex-1 rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="输入回复内容..."
              />
              <Button size="sm" onClick={() => reply(c.id)}>发送</Button>
            </div>
          )}
          {deleting === c.id && (
            <ConfirmDialog
              open
              title="删除评论"
              description="确定删除该评论及其回复吗？删除后无法恢复。"
              loading={false}
              onConfirm={() => del(c.id)}
              onCancel={() => setDeleting(null)}
            />
          )}
        </li>
      ))}
    </ul>
  );
}
