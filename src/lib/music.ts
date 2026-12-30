/**
 * 曲水 · 曲目签共享常量与纯函数
 * 客户端安全：本文件不得 import 任何 node 依赖（客户端组件 qu-shui.tsx 直接引用），
 * 服务端（种子、页面判型）同样从这里取，保持单一出处。
 */

export type TuneProvider = "netease" | "qqmusic" | "none";

/** 网易云外链播放器前缀（type=2 单曲；height 由 URL 自带，iframe 等高即可） */
export const NETEASE_OUTCHAIN_PREFIX = "https://music.163.com/outchain/player";

export const QQ_MUSIC_OUTCHAIN_PREFIX = "https://i.y.qq.com/n2/m/outchain/player/index.html";
const legacyQQPlayer = "https://i.y.qq.com/n2/m/outchain/player/share.html";

export function normalizeMusicSource(src: string) {
  return src.startsWith(legacyQQPlayer + "?")
    ? QQ_MUSIC_OUTCHAIN_PREFIX + src.slice(legacyQQPlayer.length)
    : src;
}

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
  if (normalizeMusicSource(embedUrl).startsWith(QQ_MUSIC_OUTCHAIN_PREFIX + "?")) return "qqmusic";
  return "none";
}

export function isPlatformPage(src: string) {
  if (!/^https?:\/\//i.test(src) || tuneProviderOf(src) !== "none") return false;
  try {
    const { hostname, pathname } = new URL(src);
    if (/(^|\.)y\.qq\.com$/.test(hostname)) return /^\/(?:n\/|n2\/|v8\/playsong|base\/fcgi-bin\/u)/i.test(pathname);
    if (/(^|\.)music\.163\.com$/.test(hostname)) return /^\/(?:$|(?:m\/)?(?:song|album|playlist)(?:\/|$))/.test(pathname);
    return hostname === "163cn.tv";
  } catch {
    return false;
  }
}

/** trackToSlip 的输入：后台 Track 里曲水关心的字段 */
export type TrackSlipSource = {
  id: string;
  title: string;
  artist: string;
  note?: string | null;
  cover?: string | null;
  src: string;
};

/** trackToSlip 的输出：与 qu-shui.tsx 的 QuShuiSlip 结构相容 */
export type TrackSlip = {
  id: string;
  title: string;
  artist: string;
  note: string | null;
  cover: string | null;
  provider: TuneProvider;
  embedUrl: string | null;
  link: string | null;
};

/** 从 URL 取查询参数；解析失败返回 null（纯函数，客户端安全） */
function urlParamOf(url: string, key: string): string | null {
  try {
    return new URL(url).searchParams.get(key);
  } catch {
    return null;
  }
}

/**
 * Track → 曲水签：曲水页由后台「音乐管理」的 Track 表供数（两体系在此合流）。
 * 外链播放器（网易云 outchain / QQ 音乐 share.html）直接以 src 作 embed；
 * 有播放器的签再把歌名落款反推回歌曲页链接，普通音频则以 src 本身为外链。
 */
export function trackToSlip(track: TrackSlipSource): TrackSlip {
  const provider = tuneProviderOf(track.src);
  const embedUrl = provider === "none" ? null : normalizeMusicSource(track.src);

  let link: string | null = track.src;
  if (provider === "qqmusic") {
    const songmid = urlParamOf(track.src, "songmid");
    const songKey = songmid || urlParamOf(track.src, "songid");
    link = songKey ? `https://y.qq.com/n/ryqq/songDetail/${encodeURIComponent(songKey)}` : null;
  } else if (provider === "netease") {
    const songId = urlParamOf(track.src, "id");
    link = songId ? `https://music.163.com/song?id=${songId}` : null;
  }

  return {
    id: track.id,
    title: track.title,
    artist: track.artist,
    note: track.note ?? null,
    cover: track.cover ?? null,
    provider,
    embedUrl,
    link,
  };
}
