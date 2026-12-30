import type { NextRequest } from "next/server";
import { fail, ok, requireUser } from "@/lib/api";
import { NETEASE_OUTCHAIN_PREFIX } from "@/lib/music";
import { neteaseSongId, sharedSongUrl } from "@/lib/song-share";

export async function GET(request: NextRequest) {
  if (!await requireUser()) return fail("未登录", 401);
  const share = sharedSongUrl(request.nextUrl.searchParams.get("url") ?? "");
  if (share?.provider !== "netease") return fail("请粘贴网易云单曲链接", 400);
  let url = share.url;
  let id = neteaseSongId(url);
  try {
    for (let i = 0; !id && i < 5; i++) {
      const response = await fetch(url, { method: "HEAD", redirect: "manual", signal: AbortSignal.timeout(4000) });
      const location = response.headers.get("location");
      if (response.status < 300 || response.status >= 400 || !location) break;
      url = new URL(location, url);
      if (sharedSongUrl(url.href)?.provider !== "netease") break;
      id = neteaseSongId(url);
    }
  } catch { /* 可以提示用户换用完整单曲链接 */ }
  if (!id) return fail("无法识别歌曲，请复制单曲页面的完整链接再试", 400);

  let title = "", artist = "", cover = "", album = "";
  try {
    const res = await fetch("https://music.163.com/api/song/detail/?ids=" + encodeURIComponent(JSON.stringify([Number(id)])), {
      redirect: "error", signal: AbortSignal.timeout(4000),
    });
    if (res.ok) {
      const song = (await res.json()).songs?.[0];
      if (song && String(song.id) === id) {
        title = song.name ?? "";
        artist = (song.artists ?? []).map((item: { name: string }) => item.name).join("/");
        album = song.album?.name ?? "";
        cover = (song.album?.picUrl ?? "").replace(/^http:/, "https:");
      }
    }
  } catch { /* 平台未返回资料时允许手填 */ }
  return ok({ embedUrl: NETEASE_OUTCHAIN_PREFIX + "?type=2&id=" + id + "&auto=0&height=66", title, artist, cover, album });
}
