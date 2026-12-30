/**
 * 访客侧壁纸显示偏好：与主题切换同类——只存浏览器 localStorage，不进数据库。
 * 开关按钮把 wp-off 类挂到 <html> 上，CSS 据此隐藏壁纸层与蒙层（见 globals.css），
 * 同时通知 React 卸载动态媒体；隐藏壁纸后回落墨纹背景。
 */

export const WALLPAPER_PREF_KEY = "wp-hidden";
export const WALLPAPER_PREF_EVENT = "wallpaper-preference-change";

/** 读取当前偏好；服务端或读取失败一律视为显示 */
export function readWallpaperHidden(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(WALLPAPER_PREF_KEY) === "1";
  } catch {
    return document.documentElement.classList.contains("wp-off");
  }
}

/** 应用偏好：类即时生效 + 落盘；localStorage 不可用（隐私模式等）时类仍挂上，本会话内有效 */
export function applyWallpaperHidden(hidden: boolean): void {
  document.documentElement.classList.toggle("wp-off", hidden);
  try {
    if (hidden) window.localStorage.setItem(WALLPAPER_PREF_KEY, "1");
    else window.localStorage.removeItem(WALLPAPER_PREF_KEY);
  } catch {
    // 忽略：偏好落不了盘就只当次会话生效
  }
  window.dispatchEvent(new Event(WALLPAPER_PREF_EVENT));
}

/** 同页开关和其他标签页的偏好变化均通知媒体组件，不能只用 CSS 隐藏。 */
export function subscribeWallpaperHidden(onChange: () => void): () => void {
  function onStorage(event: StorageEvent) {
    if (event.key !== WALLPAPER_PREF_KEY && event.key !== null) return;
    document.documentElement.classList.toggle("wp-off", readWallpaperHidden());
    onChange();
  }
  window.addEventListener(WALLPAPER_PREF_EVENT, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(WALLPAPER_PREF_EVENT, onChange);
    window.removeEventListener("storage", onStorage);
  };
}

/**
 * 防闪烁内联脚本：布局顶部同步执行，首帧绘制前挂好类，
 * 硬刷新时已关闭的壁纸不会先闪现再消失（对齐 next-themes 手法）。
 */
export const WALLPAPER_PREF_SCRIPT = `try{document.documentElement.classList.toggle("wp-off",localStorage.getItem(${JSON.stringify(WALLPAPER_PREF_KEY)})==="1")}catch(e){}`;
