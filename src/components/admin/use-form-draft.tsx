"use client";

import { useEffect, useRef, useState } from "react";
import type { DefaultValues, FieldValues, UseFormReturn } from "react-hook-form";
import { useAdminNav } from "./admin-nav-context";
import { Button } from "@/components/ui/button";

export function useFormDraft<T extends FieldValues, Output extends FieldValues>(form: UseFormReturn<T, unknown, Output>, resource: string, id?: string, ready = true) {
  const { username } = useAdminNav();
  const { watch, getValues, reset } = form;
  const key = `editor-draft:v1:${username}:${resource}:${id ?? "new"}`;
  const baseline = useRef(JSON.stringify(getValues()));
  const saved = useRef(false);
  const pending = useRef(false);
  const [recovery, setRecovery] = useState<T | null>(null);
  const [message, setMessage] = useState("输入后自动保存本机草稿");

  useEffect(() => {
    if (!username || !ready) return;
    baseline.current = JSON.stringify(getValues());
    const changed = () => !saved.current && JSON.stringify(getValues()) !== baseline.current;
    const persist = () => {
      if (pending.current || saved.current) return;
      try {
        if (!changed()) { localStorage.removeItem(key); return; }
        localStorage.setItem(key, JSON.stringify({ values: getValues(), savedAt: Date.now() }));
        setMessage("草稿已保存到此设备，尚未保存到网站");
      } catch { setMessage("本机草稿保存失败，请及时保存到网站"); }
    };
    try {
      const raw = localStorage.getItem(key);
      const draft = raw ? JSON.parse(raw) : null;
      if (draft?.values && typeof draft.values === "object" && !Array.isArray(draft.values)) {
        pending.current = true;
        setRecovery(draft.values);
      }
    } catch { setMessage("本机草稿不可用，请及时保存到网站"); }
    let timer: ReturnType<typeof setTimeout>;
    const subscription = watch(() => { saved.current = false; clearTimeout(timer); timer = setTimeout(persist, 500); });
    const unload = (event: BeforeUnloadEvent) => {
      if (!changed()) return;
      persist(); event.preventDefault(); event.returnValue = "";
    };
    const leave = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || !changed()) return;
      const link = event.target instanceof Element ? event.target.closest("a") : null;
      if (!link || link.target === "_blank" || link.hasAttribute("download")) return;
      const url = new URL(link.href, location.href);
      if (url.pathname === location.pathname && url.search === location.search) return;
      persist();
      if (!confirm("内容尚未保存到网站，确定离开编辑页吗？")) { event.preventDefault(); event.stopPropagation(); }
    };
    window.addEventListener("beforeunload", unload);
    document.addEventListener("click", leave, true);
    return () => { clearTimeout(timer); persist(); subscription.unsubscribe(); window.removeEventListener("beforeunload", unload); document.removeEventListener("click", leave, true); };
  }, [username, key, watch, reset, getValues, ready]);

  function markSaved() {
    saved.current = true;
    baseline.current = JSON.stringify(getValues());
    try { localStorage.removeItem(key); } catch { /* The server save has succeeded. */ }
  }
  function resolve(restore: boolean) {
    if (restore && recovery) reset(recovery as DefaultValues<T>);
    pending.current = false;
    setRecovery(null);
    try { localStorage.removeItem(key); } catch { /* Keep editing if storage is unavailable. */ }
    setMessage(restore ? "已恢复草稿，请检查后保存到网站" : "已忽略旧草稿");
  }
  const notice = <div className="grid gap-2 rounded-md border border-border bg-card p-3 text-sm" role="status">
    <p>{recovery ? "发现上次未保存的本机草稿" : message}</p>
    {recovery && <div className="flex flex-wrap gap-2"><Button type="button" variant="outline" onClick={() => resolve(true)}>恢复草稿</Button><Button type="button" variant="ghost" onClick={() => resolve(false)}>忽略草稿</Button></div>}
  </div>;
  function canLeave() {
    return saved.current || JSON.stringify(getValues()) === baseline.current || confirm("内容尚未保存到网站，确定离开编辑页吗？");
  }
  return { notice, markSaved, canLeave };
}
