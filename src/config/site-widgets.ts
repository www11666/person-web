/**
 * 前台小部件配置（纯前端，第一版不落库）：
 * 把下面的占位资源替换成你自己的音乐直链 / 照片 URL 即生效。
 * 新增 DB 模型 + Admin 后台属未来立项（见 spec「范围外」）。
 */

export interface Track {
  title: string;
  artist: string;
  /** 音频直链（mp3 等）。演示用公开稳定样本，替换成你的即可 */
  src: string;
}

export interface Photo {
  /** 照片 URL（本地 /demo/*.svg 或你的图床 https 直链） */
  src: string;
  alt: string;
  caption?: string;
  /** 拍摄/月份标注，如 "2026.03" */
  month?: string;
}

/** 播放器曲库：列表即顺序，上一首/下一首按序轮转。 */
export const musicPlaylist: Track[] = [
  { title: "回廊", artist: "SoundHelix · 01", src: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3" },
  { title: "雾港", artist: "SoundHelix · 02", src: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3" },
  { title: "旧唱片", artist: "SoundHelix · 03", src: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3" },
  { title: "夜航书", artist: "SoundHelix · 04", src: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-4.mp3" },
  { title: "晨课", artist: "SoundHelix · 05", src: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-5.mp3" },
];

/** 照片墙：8 张演示墨染占位图（本地自包含），替换成真实照片即享 sharp 管道。 */
export const photoWall: Photo[] = [
  { src: "/demo/ink-1.svg", alt: "晨光越过山坡", caption: "晨光越过山坡", month: "2026.03" },
  { src: "/demo/ink-2.svg", alt: "夜读的灯", caption: "夜读的灯", month: "2026.02" },
  { src: "/demo/ink-3.svg", alt: "海面褶皱", caption: "海面褶皱", month: "2026.01" },
  { src: "/demo/ink-4.svg", alt: "一页未写完的信", caption: "一页未写完的信", month: "2025.12" },
  { src: "/demo/ink-5.svg", alt: "雨后的窗", caption: "雨后的窗", month: "2025.11" },
  { src: "/demo/ink-6.svg", alt: "旧站台的黄昏", caption: "旧站台的黄昏", month: "2025.10" },
  { src: "/demo/ink-7.svg", alt: "山脊线", caption: "山脊线", month: "2025.09" },
  { src: "/demo/ink-8.svg", alt: "等一场雪", caption: "等一场雪", month: "2025.08" },
];
