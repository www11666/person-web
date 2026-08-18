/**
 * Markdown 处理工具：目录提取、阅读时长、净化 Schema
 */
import GitHubSlugger from "github-slugger";
import { defaultSchema } from "rehype-sanitize";
import type { TocItem } from "@/types";

/**
 * 提取 Markdown 中的标题，生成目录（TOC）
 * 跳过围栏代码块内的标题；slug 与 remark-slug 保持一致
 */
export function extractHeadings(markdown: string): TocItem[] {
  const lines = markdown.split(/\r?\n/);
  const slugger = new GitHubSlugger();
  const toc: TocItem[] = [];
  let inFence = false;

  for (const line of lines) {
    const fenceMatch = line.match(/^\s*(```|~~~)/);
    if (fenceMatch) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;

    const headingMatch = line.match(/^(#{1,6})\s+(.+?)\s*#*\s*$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = headingMatch[2].trim();
      if (!text) continue;
      toc.push({ level, text, slug: slugger.slug(text) });
    }
  }

  return toc;
}

/**
 * rehype-sanitize 自定义 Schema
 * 在默认白名单基础上放行代码高亮所需的 className、链接 target/rel 与 GFM 任务列表 input
 */
export const sanitizeSchema = {
  ...defaultSchema,
  // 标题 id 用于目录锚点跳转，禁用默认的 user-content- 前缀，保证与 extractHeadings 的 slug 一致
  clobber: [],
  attributes: {
    ...defaultSchema.attributes,
    code: [...(defaultSchema.attributes?.code ?? []), ["className"]],
    span: [...(defaultSchema.attributes?.span ?? []), ["className"]],
    pre: [...(defaultSchema.attributes?.pre ?? []), ["className"]],
    a: [...(defaultSchema.attributes?.a ?? []), ["target"], ["rel"]],
    input: [...(defaultSchema.attributes?.input ?? []), ["type"], ["checked"], ["disabled"]],
  },
};
