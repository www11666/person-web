import {
  mulberry32,
  wallpaperParams,
  photoOrder,
  playlistIndex,
} from "../src/lib/seed";

function assert(cond: boolean, label: string) {
  if (!cond) throw new Error(`ASSERT FAIL: ${label}`);
}

// mulberry32 确定性
const a = mulberry32(123);
const b = mulberry32(123);
for (let i = 0; i < 5; i++) assert(a() === b(), "mulberry32 deterministic");
assert(mulberry32(1)() !== mulberry32(2)(), "mulberry32 differs by seed");

// wallpaperParams 确定性 + 范围
const w1 = wallpaperParams(42);
const w2 = wallpaperParams(42);
assert(w1.particles === w2.particles, "wallpaperParams deterministic");
assert(w1.particles >= 14 && w1.particles <= 29, "particles in 14..29");
assert(w1.weaveLines >= 3 && w1.weaveLines <= 6, "weaveLines in 3..6");

// photoOrder 是 [0..count) 的排列
const order = photoOrder(7, 8);
assert(order.length === 8, "photoOrder length");
assert(new Set(order).size === 8, "photoOrder is a permutation");
assert(photoOrder(7, 8).join(",") === order.join(","), "photoOrder deterministic");

// playlistIndex 越界安全
assert(playlistIndex(9, 5) >= 0 && playlistIndex(9, 5) < 5, "playlistIndex in range");
assert(playlistIndex(9, 0) === 0, "playlistIndex empty");

console.log("verify-seed: all assertions passed");
