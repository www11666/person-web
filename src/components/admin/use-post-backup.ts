"use client";

import { useEffect, useRef, useState } from "react";
import type { UseFormReturn } from "react-hook-form";
import type { z } from "zod";
import type { postSchema } from "@/lib/validators";
import { postDraftKey, readPostDraft, type PostDraft } from "@/lib/post-draft";

type Values = z.infer<typeof postSchema>;

export function usePostBackup(form: UseFormReturn<z.input<typeof postSchema>, unknown, Values>, username: string, type: string, id?: string) {
  const { getValues, reset, watch } = form;
  const key = postDraftKey(username, type, id);
  const baseline = useRef(JSON.stringify(getValues()));
  const finished = useRef(false);
  const recoveryPending = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const [recovery, setRecovery] = useState<PostDraft | null>(null);
  const [message, setMessage] = useState("输入后自动备份到当前浏览器，尚未保存到网站。");

  useEffect(() => {
    if (!username) return;
    const changed = () => !finished.current && JSON.stringify(getValues()) !== baseline.current;
    const persist = () => {
      if (recoveryPending.current || finished.current) return;
      try {
        if (!changed()) {
          localStorage.removeItem(key);
          setMessage("输入后自动备份到当前浏览器，尚未保存到网站。");
          return;
        }
        const savedAt = new Date().toISOString();
        localStorage.setItem(key, JSON.stringify({ version: 1, savedAt, values: getValues() }));
        setMessage(`本机备份于 ${new Date(savedAt).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" })}，尚未保存到网站。`);
      } catch {
        setMessage("本机备份不可用，请及时点击保存。");
      }
    };
    try {
      const draft = readPostDraft(localStorage.getItem(key));
      if (draft && draft.values.type === type && JSON.stringify(draft.values) !== baseline.current) {
        recoveryPending.current = true;
        setRecovery(draft);
      }
    } catch {
      setMessage("本机备份不可用，请及时点击保存。");
    }
    const subscription = watch(() => {
      clearTimeout(timer.current);
      timer.current = setTimeout(persist, 800);
    });
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (!changed()) return;
      persist();
      event.preventDefault();
      event.returnValue = "";
    };
    const onLink = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = event.target instanceof Element ? event.target.closest("a") : null;
      if (!anchor || anchor.target === "_blank" || anchor.hasAttribute("download") || !changed()) return;
      const url = new URL(anchor.href, location.href);
      if (url.origin === location.origin && url.pathname === location.pathname && url.search === location.search) return;
      persist();
      if (!window.confirm("内容尚未保存到网站，确定离开编辑页吗？")) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("click", onLink, true);
    return () => {
      clearTimeout(timer.current);
      persist();
      subscription.unsubscribe();
      window.removeEventListener("beforeunload", beforeUnload);
      document.removeEventListener("click", onLink, true);
    };
  }, [getValues, watch, key, username, type]);

  function resolveRecovery(restore: boolean) {
    if (restore && recovery) reset(recovery.values);
    recoveryPending.current = false;
    setRecovery(null);
    if (restore) setMessage("已恢复本机备份，请检查内容后保存到网站。");
    else {
      try { localStorage.removeItem(key); } catch { /* 浏览器可禁止存储 */ }
    }
  }

  function markSaved() {
    finished.current = true;
    clearTimeout(timer.current);
    try { localStorage.removeItem(key); } catch { /* 服务端保存已成功 */ }
  }

  function canLeave() {
    return finished.current || JSON.stringify(getValues()) === baseline.current || window.confirm("内容尚未保存到网站，确定离开编辑页吗？");
  }

  return { recovery, message, resolveRecovery, markSaved, canLeave };
}
