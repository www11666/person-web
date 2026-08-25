/**
 * 活印章 · 生成式身份 — 种子系统
 *
 * 一个无副作用的纯函数模块，可在服务端（RSC）与客户端（"use client"）
 * 同时安全导入。baseSeed 由「用户名 + 最近一篇已发布内容的发布时间」派生，
 * 保证同一内容状态下 SSR 与客户端首帧一致；revision 由访客「再生成」控件
 * 叠加，形成同一枚印章但几度之差的微调。
 */

/** FNV-1a 32 位哈希（无碰撞/可复现，且与运行顺序无关）。 */
export function fnv1a(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** 由 baseSeed 与 revision 合成最终作画种子。 */
export function combineSeeds(base: number, revision: number): number {
  return fnv1a(`${base}:${revision}`);
}

/** 母色系（群青藏蓝）内波动：224–232（母色 ~228 ±4）。 */
export function hueFromSeed(seed: number): number {
  return 224 + (seed % 9);
}

/** 印章形态参数：由种子整数派生的确定性几何参数。 */
export interface SealGeometry {
  /** 外框线宽（0–3 档） */
  border: number;
  /** 内框与中字的旋转偏移角度（-2 – 2） */
  tilt: number;
  /** 左上角是否切角（盖章不齐） */
  notch: boolean;
  /** 内铺线的数量（2–5 条） */
  lattice: number;
  /** 经纬铺线群组的整体旋转 */
  weaveRotate: number;
  /** 呼吸动画时长（秒） */
  breathe: number;
  /** 中央文字字号 */
  charSize: number;
}

export function sealGeometry(seed: number): SealGeometry {
  return {
    border: 2.4 + ((seed >>> 2) % 3) * 0.55,
    tilt: (((seed >>> 5) % 9) - 4) / 2, // -2 … 2 度
    notch: ((seed >>> 8) & 1) === 1,
    lattice: 2 + ((seed >>> 10) % 4), // 2–5
    weaveRotate: ((seed >>> 13) % 7) - 3, // -3 … 3 度
    breathe: 2.6 + ((seed >>> 16) % 6) * 0.2,
    charSize: 26 + ((seed >>> 19) % 4) * 2,
  };
}