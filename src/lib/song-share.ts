/** 分享面板有时会把歌曲名、链接和中文括号一起复制。 */
export function sharedSongUrl(text: string) {
  const raw = text.match(/https?:\/\/[^\s<>"'，。；、（）【】《》]+/i)?.[0].replace(/[),.;]+$/, "");
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.username || url.password || url.port) return null;
    if (url.hostname === "y.qq.com" || url.hostname.endsWith(".y.qq.com")) return { provider: "qqmusic" as const, url };
    if (["music.163.com", "y.music.163.com", "163cn.tv"].includes(url.hostname)) return { provider: "netease" as const, url };
  } catch {}
  return null;
}

export function neteaseSongId(url: URL) {
  const page = url.hash.startsWith("#/") ? new URL(url.hash.slice(1), url.origin) : url;
  const path = page.pathname.replace(/\/$/, "");
  if (!/^\/(?:m\/|m\/s\/)?song(?:\/\d+)?$/.test(path)) return null;
  const id = page.searchParams.get("id") ?? path.match(/\/(\d+)$/)?.[1];
  return id && /^\d{1,20}$/.test(id) ? id : null;
}
