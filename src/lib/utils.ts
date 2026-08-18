/**
 * 通用工具函数
 */
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import dayjs from "dayjs";
import type { SocialLinks } from "@/types";

/** 合并 Tailwind 类名 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/** 格式化日期 */
export function formatDate(date: Date | string | null | undefined): string {
  if (!date) return "";
  return dayjs(date).format("YYYY年MM月DD日");
}

/** 格式化日期（短格式，用于归档等场景） */
export function formatDateShort(date: Date | string | null | undefined): string {
  if (!date) return "";
  return dayjs(date).format("YYYY-MM-DD");
}

/** 将名称转为 URL 友好的 slug（小写、空格与特殊字符转为连字符） */
export function slugify(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

/** 解析社交链接：兼容字符串（SQLite JSON 字符串）与对象两种存储 */
export function parseSocialLinks(value: string | null | undefined): SocialLinks {
  if (!value) return {};
  if (typeof value === "object") return value as SocialLinks;
  try {
    const parsed = JSON.parse(value);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as SocialLinks;
    }
    return {};
  } catch {
    return {};
  }
}

/** 序列化社交链接为 JSON 字符串（存储用） */
export function serializeSocialLinks(links: SocialLinks): string {
  const cleaned: Record<string, string> = {};
  for (const [key, value] of Object.entries(links)) {
    if (value && typeof value === "string" && value.trim()) {
      cleaned[key] = value.trim();
    }
  }
  return JSON.stringify(cleaned);
}

/** 估算 Markdown 阅读时长（分钟），中文按 350 字/分钟、英文按 200 词/分钟 */
export function estimateReadingTime(markdown: string): number {
  const text = markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`[^`]*`/g, " ");
  const cjkCount = (text.match(/[\u4e00-\u9fff\u3400-\u4dbf]/g) ?? []).length;
  const words = text
    .replace(/[\u4e00-\u9fff\u3400-\u4dbf]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.max(1, Math.ceil(cjkCount / 350 + words / 200));
}

/** JSON-LD 安全序列化（防止 </script> 注入） */
export function safeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c").replace(/>/g, "\\u003e");
}

/** 分页信息计算 */
export function getPagination(total: number, page: number, pageSize: number) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  return {
    totalPages,
    page: safePage,
    hasPrev: safePage > 1,
    hasNext: safePage < totalPages,
    from: (safePage - 1) * pageSize + 1,
    to: Math.min(total, safePage * pageSize),
  };
}

/** 解析 JSON 数组字符串（SQLite 存储），非法或非数组返回空数组 */
export function parseStringArray(value: string | null | undefined): string[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === "string" && item.trim() !== "");
  } catch {
    return [];
  }
}

/** 序列化字符串数组为 JSON 字符串（过滤空项） */
export function serializeStringArray(items: string[]): string {
  return JSON.stringify(items.filter((item) => typeof item === "string" && item.trim() !== ""));
}
