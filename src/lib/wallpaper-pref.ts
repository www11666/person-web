/**
 * 访客侧壁纸显示偏好：与主题切换同类——只存浏览器 localStorage，不进数据库。
 * 开关按钮把 wp-off 类挂到 <html> 上，CSS 据此隐藏壁纸层与蒙层（见 globals.css），
 * 不经 React 重渲染；墨纹背景始终垫底，隐藏壁纸即自然回落墨纹。
 */

export const WALLPAPER_PREF_KEY = "wp-hidden";

/** 读取当前偏好；服务端或读取失败一律视为显示 */
export function readWallpaperHidden(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(WALLPAPER_PREF_KEY) === "1";
  } catch {
    return false;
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
}

/**
 * 防闪烁内联脚本：布局顶部同步执行，首帧绘制前挂好类，
 * 硬刷新时已关闭的壁纸不会先闪现再消失（对齐 next-themes 手法）。
 */
export const WALLPAPER_PREF_SCRIPT = `try{if(localStorage.getItem(${JSON.stringify(WALLPAPER_PREF_KEY)})==="1")document.documentElement.classList.add("wp-off")}catch(e){}`;
