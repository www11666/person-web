import { NextRequest } from "next/server";
import { GET as netease } from "@/app/api/admin/netease/resolve/route";
import { GET as qq } from "@/app/api/admin/qqmusic/resolve/route";
import { sharedSongUrl } from "./song-share";

jest.mock("@/lib/api", () => ({
  requireUser: async () => ({ user: { id: "owner" } }),
  ok: (data: unknown) => Response.json({ data }),
  fail: (error: string, status: number) => Response.json({ error }, { status }),
  handleApiError: () => new Response(null, { status: 500 }),
}));

const originalFetch = global.fetch;
afterEach(() => { global.fetch = originalFetch; });
function request(url: string) {
  return new NextRequest("http://localhost/resolve?url=" + encodeURIComponent(url));
}

test("recognizes links embedded in share text", () => {
  expect(sharedSongUrl("分享单曲（https://163cn.tv/fixture）")?.url.href).toBe("https://163cn.tv/fixture");
  expect(sharedSongUrl("https://y.qq.com.example.org/")).toBeNull();
});

test.each(["https://music.163.com/#/song?id=123", "https://y.music.163.com/m/song?id=123"])("recognizes a NetEase single %s even without metadata", async url => {
  global.fetch = jest.fn().mockRejectedValue(new Error("offline"));
  const { data } = await (await netease(request(url))).json();
  expect(data.embedUrl).toContain("type=2&id=123&");
});

test("resolves a NetEase short link and fills song details", async () => {
  global.fetch = jest.fn().mockResolvedValueOnce(new Response(null, { status: 302, headers: { location: "https://music.163.com/song?id=123" } }))
    .mockResolvedValueOnce(Response.json({ songs: [{ id: 123, name: "Fixture", artists: [{ name: "Artist" }] }] }));
  const { data } = await (await netease(request("https://163cn.tv/fixture"))).json();
  expect(data).toMatchObject({ title: "Fixture", artist: "Artist" });
});

test("rejects playlist URLs", async () => {
  global.fetch = jest.fn().mockResolvedValue(new Response(null));
  expect((await netease(request("https://music.163.com/playlist?id=123"))).status).toBe(400);
});

test("recognizes QQ short links with canonical song IDs", async () => {
  global.fetch = jest.fn().mockResolvedValueOnce(new Response(null, { status: 302, headers: { location: "https://y.qq.com/n/ryqq/songDetail/123" } }))
    .mockResolvedValueOnce(new Response(null)).mockResolvedValueOnce(Response.json({ song: [{ name: "Test", singer: [{ name: "A" }], id: 123 }] }));
  const { data } = await (await qq(request("https://c6.y.qq.com/base/fcgi-bin/u?x=fixture"))).json();
  expect(data).toMatchObject({ title: "Test", artist: "A", embedUrl: expect.stringContaining("songid=123") });
});
