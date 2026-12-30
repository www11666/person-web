import { z } from "zod";
import { postSchema } from "@/lib/validators";

// 本机备份允许标题、正文、分类尚未填完，发布校验仍由 postSchema 负责。
const draftSchema = z.object({
  version: z.literal(1),
  savedAt: z.string().datetime(),
  values: postSchema.extend({
    title: z.string(), slug: z.string(), content: z.string(), categoryId: z.string(),
    excerpt: z.string().optional(), coverImage: z.string().optional(),
  }),
});

export type PostDraft = z.infer<typeof draftSchema>;

export function postDraftKey(username: string, type: string, id?: string) {
  return `personal-site:draft:v1:${encodeURIComponent(username)}:${type}:${id ?? "new"}`;
}

export function readPostDraft(raw: string | null): PostDraft | null {
  if (!raw) return null;
  try {
    const result = draftSchema.safeParse(JSON.parse(raw));
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}
