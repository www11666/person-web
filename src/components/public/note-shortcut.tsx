"use client";

import Link from "next/link";
import { SquarePen } from "lucide-react";
import { useEffect, useState } from "react";
import { hasNoteDraftContent, noteDraftKey, openNoteDrafts, readNoteDraft } from "@/lib/note-draft";

export function NoteShortcut({ username }: { username: string }) {
  const [hasDraft, setHasDraft] = useState(false);

  useEffect(() => {
    let revision = 0;
    async function refresh() {
      const current = ++revision;
      let db: IDBDatabase | undefined;
      try {
        db = await openNoteDrafts();
        const draft = await readNoteDraft(db, noteDraftKey(username));
        if (current === revision) setHasDraft(hasNoteDraftContent(draft));
      } catch {
        if (current === revision) setHasDraft(false);
      } finally {
        db?.close();
      }
    }
    void refresh();
    window.addEventListener("focus", refresh);
    window.addEventListener("pageshow", refresh);
    return () => {
      revision++;
      window.removeEventListener("focus", refresh);
      window.removeEventListener("pageshow", refresh);
    };
  }, [username]);

  return (
    <Link href="/admin/notes/new" className="inline-flex min-h-11 items-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">
      <SquarePen aria-hidden="true" className="h-4 w-4" />
      {hasDraft ? "继续草稿" : "写说说"}
    </Link>
  );
}
