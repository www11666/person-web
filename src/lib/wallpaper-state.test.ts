import { buildWallpaperScenes, getWallpaperPlayback } from "./wallpaper-state";

const wallpapers = [
  { type: "video", src: "/a.mp4", poster: "/still.jpg" },
  { type: "gif", src: "/b.gif", poster: null },
  { type: "gif", src: "/c.gif", poster: null },
];
const environment = { ready: true, hidden: false, reducedMotion: false, visible: true };

describe("壁纸场景", () => {
  it.each([true, false])("图片在宽屏与窄屏都独立全屏显示（wide=%s）", wide => {
    const image = { type: "image", src: "/photo.jpg", poster: null };
    const scenes = buildWallpaperScenes([image, ...wallpapers], wide);
    expect(scenes[0]).toEqual({ ...image, kind: "image" });
  });
  it("窄屏为每张 GIF 提供可显示的独立场景，不轮换到被隐藏的画片群", () => {
    expect(buildWallpaperScenes(wallpapers, false).map(s => s.kind)).toEqual(["video", "gif", "gif"]);
  });
  it("宽屏把 GIF 合成一个画片群", () => {
    expect(buildWallpaperScenes(wallpapers, true).map(s => s.kind)).toEqual(["video", "gif-cluster"]);
  });
  it("跳过加载失败的素材，保留能显示的场景", () => {
    expect(buildWallpaperScenes(wallpapers, false, new Set(["/a.mp4", "/b.gif"])).map(s => s.src)).toEqual(["/c.gif"]);
  });
  it("仅有 GIF 的手机页面也有可显示的场景", () => {
    expect(buildWallpaperScenes(wallpapers.slice(1), false)).toHaveLength(2);
  });
});

describe("壁纸运行状态", () => {
  it("关闭壁纸时卸载动态资源且不继续轮换", () => {
    expect(getWallpaperPlayback({ ...environment, hidden: true })).toEqual({ mountVideo: false, mountAnimated: false, showPoster: false, playVideo: false, rotate: false });
  });
  it("减少动态效果时保留静态封面，禁止视频和 GIF/网页源", () => {
    expect(getWallpaperPlayback({ ...environment, reducedMotion: true })).toEqual({ mountVideo: false, mountAnimated: false, showPoster: true, playVideo: false, rotate: false });
  });
  it("读取浏览器偏好之前不加载动态资源", () => {
    expect(getWallpaperPlayback({ ...environment, ready: false }).mountVideo).toBe(false);
    expect(getWallpaperPlayback({ ...environment, ready: false }).mountAnimated).toBe(false);
  });
  it("切走标签页后暂停视频、卸载动画素材并停止轮换", () => {
    expect(getWallpaperPlayback({ ...environment, visible: false })).toEqual({ mountVideo: true, mountAnimated: false, showPoster: false, playVideo: false, rotate: false });
  });
  it("返回页面且允许动态时恢复播放和轮换", () => {
    expect(getWallpaperPlayback(environment)).toEqual({ mountVideo: true, mountAnimated: true, showPoster: false, playVideo: true, rotate: true });
  });
});
