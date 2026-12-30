import type { NextRequest } from "next/server";
import { ok, fail, requireUser, handleApiError } from "@/lib/api";
import { QQ_MUSIC_EMBED_PREFIX } from "@/lib/validators";

export const dynamic = "force-dynamic";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

/** 只允许 QQ 音乐页面域名，防止被当成通用代理（SSRF） */
function isAllowedUrl(raw: string): boolean {
  try {
    const url = new URL(raw);
    return (
      (url.protocol === "https:" || url.protocol === "http:") &&
      (url.hostname === "y.qq.com" || url.hostname.endsWith(".y.qq.com"))
    );
  } catch {
    return false;
  }
}

interface SongMeta {
  title: string | null;
  artist: string | null;
  album: string | null;
  cover: string | null;
  songid: string | null;
}

/** 从 fcg_play_single_song.fcg 的 JSON 里宽容地取字段（接口结构不稳定） */
function parseMetaJson(json: unknown): SongMeta | null {
  const root = json as Record<string, unknown> | null;
  if (!root) return null;
  const candidate = Array.isArray(root.song) ? root.song[0] : (root.song ?? root.data);
  const song = (Array.isArray(candidate) ? candidate[0] : candidate) as Record<string, unknown> | undefined;
  if (!song || typeof song !== "object") return null;
  const album = song.album as Record<string, unknown> | undefined;
  const singers = Array.isArray(song.singer) ? (song.singer as Array<{ name?: string }>) : [];
  const albumMid = typeof album?.mid === "string" ? album.mid : null;
  return {
    title: typeof song.name === "string" ? song.name : (typeof song.title === "string" ? song.title : null),
    artist: singers.map((s) => s.name).filter(Boolean).join("/") || null,
    album: typeof album?.name === "string" ? album.name : null,
    cover: albumMid ? `https://y.gtimg.cn/music/photo_new/T002R500x500M000${albumMid}.jpg` : null,
    songid: typeof song.id === "number" ? String(song.id) : (typeof song.songid === "number" ? String(song.songid) : null),
  };
}

/** 解析 QQ 音乐分享链接 → 官方外链 iframe 地址 + 歌曲元数据（仅元数据，不涉及音频流与账号） */
export async function GET(request: NextRequest) {
  const session = await requireUser();
  if (!session) return fail("未登录", 401);
  try {
    const raw = request.nextUrl.searchParams.get("url");
    if (!raw) return fail("缺少 url 参数", 400);
    if (!isAllowedUrl(raw)) return fail("仅支持 QQ 音乐的分享链接", 400);

    // 跟随短链跳转，拿到真实页面地址（APP 分享出来的是 c*.y.qq.com 短链）
    let finalUrl = raw;
    let html = "";
    try {
      const signal = AbortSignal.timeout(8000);
      for (let hop = 0; hop < 5; hop++) {
        const res = await fetch(finalUrl, { redirect: "manual", headers: { "User-Agent": UA }, signal });
        const location = res.headers.get("location");
        if (res.status >= 300 && res.status < 400 && location) {
          await res.body?.cancel();
          const next = new URL(location, finalUrl).href;
          if (!isAllowedUrl(next)) return fail("链接没有跳转到 QQ 音乐单曲页", 400);
          finalUrl = next;
          continue;
        }
        if (res.ok && res.headers.get("content-type")?.includes("text/html")) html = await res.text();
        else await res.body?.cancel();
        break;
      }
    } catch {
      // 拉不到页面也能凭链接本身解析 songmid/songid
    }

    if (/taoge|playlist/i.test(finalUrl)) {
      return fail("暂只支持单曲分享链接，歌单请逐首添加", 400);
    }

    const midMatch = finalUrl.match(/\/(?:songDetail|song)\/([0-9A-Za-z]+)/i) ?? finalUrl.match(/[?&]songmid=([0-9A-Za-z]+)/);
    const idMatch = finalUrl.match(/[?&]songid=(\d+)/);
    // 新版分享链接的 songDetail 路径里可能是纯数字 songid，不能当成 songmid（songmid 恒含字母）
    const midCandidate = midMatch?.[1] ?? null;
    const songmid = midCandidate && !/^\d+$/.test(midCandidate) ? midCandidate : null;
    let songid = idMatch?.[1] ?? (midCandidate && /^\d+$/.test(midCandidate) ? midCandidate : null);

    // 元数据：先试公开曲目信息接口，再从页面兜底（songmid/songid 均可查询）
    let meta: SongMeta | null = null;
    if (songmid || songid) {
      try {
        const query = songmid ? `songmid=${songmid}` : `songid=${songid}`;
        const res = await fetch(
          `https://c.y.qq.com/v8/fcg-bin/fcg_play_single_song.fcg?${query}&format=json`,
          { headers: { "User-Agent": UA, Referer: "https://y.qq.com/" }, signal: AbortSignal.timeout(8000) },
        );
        // QQ 接口返回 GBK 编码，fetch 只按 UTF-8 解，需按字节探测后用 GBK 重解
        const buf = await res.arrayBuffer();
        let text = new TextDecoder("utf-8").decode(buf);
        if (text.includes("�")) text = new TextDecoder("gbk").decode(buf);
        meta = parseMetaJson(JSON.parse(text));
        if (meta?.songid) songid = meta.songid;
      } catch {
        // 元数据拿不到不阻塞，标题歌手可手填
      }
    }
    if (!songid && html) {
      songid = html.match(/"songid"\s*:\s*(\d+)/)?.[1] ?? null;
    }
    if (meta && !meta.title && html) {
      meta.title = html.match(/<title>([^<]+?)\s*-\s*[^<]*-?\s*QQ音乐/)?.[1] ?? null;
    }

    const embedUrl = songid
      ? `${QQ_MUSIC_EMBED_PREFIX}?songid=${songid}`
      : songmid
        ? `${QQ_MUSIC_EMBED_PREFIX}?songmid=${songmid}`
        : null;
    if (!embedUrl) return fail("未能从链接中识别出歌曲，请确认是单曲分享链接", 400);

    return ok({
      embedUrl,
      songmid,
      title: meta?.title ?? null,
      artist: meta?.artist ?? null,
      album: meta?.album ?? null,
      cover: meta?.cover ?? null,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
