"use client";

import { useState } from "react";
import { Eye, PenLine, Columns2 } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { MarkdownRenderer } from "@/components/public/markdown-renderer";
import { cn } from "@/lib/utils";

type EditorView = "edit" | "preview" | "split";

export interface MarkdownEditorProps {
  value: string;
  onChange: (value: string) => void;
}

export function MarkdownEditor({ value, onChange }: MarkdownEditorProps) {
  const [view, setView] = useState<EditorView>("split");

  const views: Array<{ key: EditorView; label: string; icon: typeof PenLine }> = [
    { key: "edit", label: "编辑", icon: PenLine },
    { key: "preview", label: "预览", icon: Eye },
    { key: "split", label: "分屏", icon: Columns2 },
  ];

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-1">
        {views.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setView(item.key)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
              view === item.key
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-muted"
            )}
          >
            <item.icon className="h-3.5 w-3.5" />
            {item.label}
          </button>
        ))}
      </div>

      <div className={cn("grid gap-2", view === "split" && "lg:grid-cols-2")}>
        {view !== "preview" && (
          <Textarea
            value={value}
            onChange={(event) => onChange(event.target.value)}
            placeholder="使用 Markdown 语法书写正文..."
            className="min-h-[480px] font-mono text-sm leading-relaxed"
            aria-label="Markdown 正文"
          />
        )}
        {view !== "edit" && (
          <div className="max-h-[480px] min-h-[200px] overflow-y-auto rounded-md border border-input bg-background p-4">
            {value.trim() ? (
              <MarkdownRenderer content={value} />
            ) : (
              <p className="text-sm text-muted-foreground">预览区域：开始输入后实时渲染</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
