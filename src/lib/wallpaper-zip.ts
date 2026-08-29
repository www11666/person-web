/**
 * 网页壁纸 zip 校验（纯函数，便于单独验证）：
 *  - safeEntryPath：zip-slip 防护（绝对路径 / .. 段 / 盘符 → null）
 *  - resolveRootPrefix：根目录判定（根部有 index.html 直接用；
 *    否则恰好一层包裹文件夹且其下有 index.html 时自动下钻）
 */

/** 归一化并校验单个 zip 条目路径；非法返回 null */
export function safeEntryPath(entryName: string): string | null {
  const normalized = entryName.replace(/\\/g, "/");
  if (/^[a-zA-Z]:/.test(normalized)) return null; // 盘符
  if (normalized.startsWith("/")) return null; // 绝对路径
  const parts = normalized.split("/");
  if (parts.some((p) => p === "..")) return null; // 路径穿越
  return parts.join("/");
}

export type ZipEntryInfo = { entryName: string; isDirectory: boolean };

/**
 * 计算解压根目录前缀：
 *  - 根部直接有 index.html → ""
 *  - 恰好一个顶层文件夹且其下有 index.html → "文件夹名/"
 *  - 其余（找不到入口 / 多个顶层文件夹）→ null
 */
export function resolveRootPrefix(entries: ZipEntryInfo[]): string | null {
  const files = entries
    .filter((e) => !e.isDirectory)
    .map((e) => safeEntryPath(e.entryName))
    .filter((p): p is string => p !== null);
  if (files.some((p) => p === "index.html")) return "";
  const tops = new Set(files.map((p) => p.split("/")[0]));
  if (tops.size !== 1) return null;
  const prefix = `${Array.from(tops)[0]}/`;
  if (files.some((p) => p === `${prefix}index.html`)) return prefix;
  return null;
}
