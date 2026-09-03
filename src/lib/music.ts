/**
 * 曲水 · 曲目签共享常量与纯函数
 * 客户端安全：本文件不得 import 任何 node 依赖（客户端组件 qu-shui.tsx 直接引用），
 * 服务端（种子、页面判型）同样从这里取，保持单一出处。
 */

export type TuneProvider = "netease" | "qqmusic" | "none";

/** 网易云外链播放器前缀（type=2 单曲；height 由 URL 自带，iframe 等高即可） */
export const NETEASE_OUTCHAIN_PREFIX = "https://music.163.com/outchain/player";

/** QQ 音乐官方外链播放器前缀（与 validators.ts 的 QQ_MUSIC_EMBED_PREFIX 同源；旧 Track 体系清理时合并） */
export const QQ_MUSIC_OUTCHAIN_PREFIX = "https://i.y.qq.com/n2/m/outchain/player/share.html";

/** 官方外链播放器原生高度：网易 small 档 66px，QQ share 档沿用既有播放器的 120px */
export const TUNE_EMBED_HEIGHT: Record<Exclude<TuneProvider, "none">, number> = {
  netease: 66,
  qqmusic: 120,
};

/** 落款署名：无外链播放器返回 null */
export function tuneProviderLabel(provider: TuneProvider): string | null {
  if (provider === "netease") return "网易云音乐";
  if (provider === "qqmusic") return "QQ音乐";
  return null;
}

/** 前缀嗅探：provider 的单一判据就是 embedUrl 本身 */
export function tuneProviderOf(embedUrl: string | null | undefined): TuneProvider {
  if (!embedUrl) return "none";
  if (embedUrl.startsWith(NETEASE_OUTCHAIN_PREFIX)) return "netease";
  if (embedUrl.startsWith(QQ_MUSIC_OUTCHAIN_PREFIX)) return "qqmusic";
  return "none";
}
