/**
 * Track → 曲水签映射（trackToSlip）的单测
 * 曲水页由后台「音乐管理」的 Track 表供数：外链播放器直接复用 src，
 * 并按 provider 反推歌曲页落款链接。
 */
import { isPlatformPage, trackToSlip } from "./music";

describe("trackToSlip", () => {
  it("为只有数字 songid 的已有 QQ 曲目提供官方歌曲页入口", () => {
    const src = "https://i.y.qq.com/n2/m/outchain/player/share.html?songid=370870467";
    const slip = trackToSlip({ id: "t", title: "夜的尽头", artist: "G.E.M.", src });
    expect(slip.embedUrl).toBe("https://i.y.qq.com/n2/m/outchain/player/index.html?songid=370870467");
    expect(slip.link).toBe("https://y.qq.com/n/ryqq/songDetail/370870467");
  });

  it("QQ音乐外链（outchain share.html）：provider=qqmusic，embed 复用 src，link 反推歌曲页", () => {
    const src = "https://i.y.qq.com/n2/m/outchain/player/index.html?songmid=002E3MtF0IAMMY";
    expect(
      trackToSlip({
        id: "t1",
        title: "光年之外",
        artist: "G.E.M. 邓紫棋",
        note: "缘分落地生根，声音越过光年。",
        cover: "https://y.gtimg.cn/cover.jpg",
        src,
      })
    ).toEqual({
      id: "t1",
      title: "光年之外",
      artist: "G.E.M. 邓紫棋",
      note: "缘分落地生根，声音越过光年。",
      cover: "https://y.gtimg.cn/cover.jpg",
      provider: "qqmusic",
      embedUrl: src,
      link: "https://y.qq.com/n/ryqq/songDetail/002E3MtF0IAMMY",
    });
  });

  it("网易云 outchain 地址：provider=netease，link 反推歌曲页", () => {
    const src = "https://music.163.com/outchain/player?type=2&id=186016&auto=0&height=66";
    const slip = trackToSlip({ id: "t2", title: "晴天", artist: "周杰伦", note: null, cover: null, src });
    expect(slip.provider).toBe("netease");
    expect(slip.embedUrl).toBe(src);
    expect(slip.link).toBe("https://music.163.com/song?id=186016");
  });

  it("普通音频直链：无内嵌播放器，src 原样作外链", () => {
    const slip = trackToSlip({
      id: "t3",
      title: "雨落屋檐",
      artist: "声音图书馆",
      note: null,
      cover: null,
      src: "https://example.com/rain.mp3",
    });
    expect(slip.provider).toBe("none");
    expect(slip.embedUrl).toBeNull();
    expect(slip.link).toBe("https://example.com/rain.mp3");
  });

  it("本地上传音频同样落 none，link 指向文件本身", () => {
    const slip = trackToSlip({ id: "t4", title: "夜车", artist: "城市漫游者", note: null, cover: null, src: "/uploads/audio/night-drive.mp3" });
    expect(slip.provider).toBe("none");
    expect(slip.link).toBe("/uploads/audio/night-drive.mp3");
  });

  it("note/cover 可空：落 null 而非 undefined（QuShuiSlip 字段可空约定）", () => {
    const slip = trackToSlip({ id: "t5", title: "泡沫", artist: "邓紫棋", note: null, cover: null, src: "https://example.com/f.mp3" });
    expect(slip.note).toBeNull();
    expect(slip.cover).toBeNull();
    expect("note" in slip).toBe(true);
  });
});

it("区分普通平台网页、已嵌入的播放器与真正的音频文件", () => {
  expect(isPlatformPage("https://y.qq.com/n/ryqq_v2/player")).toBe(true);
  expect(isPlatformPage("https://music.163.com/song?id=186016")).toBe(true);
  expect(isPlatformPage("https://music.163.com/outchain/player?type=2&id=186016")).toBe(false);
  expect(isPlatformPage("/uploads/audio/example.mp3")).toBe(false);
});
