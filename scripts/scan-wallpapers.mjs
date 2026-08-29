#!/usr/bin/env node
/**
 * 扫描 Wallpaper Engine 工坊目录，按类型列出壁纸：
 *   web   → 含 index.html（网页壁纸，浏览器可用）
 *   video → 含 .mp4 / .webm（视频壁纸，可直接上传）
 *   scene → 仅 .pkg（浏览器不支持）
 *   app   → 含 .exe（不支持）
 *
 * 用法：node scripts/scan-wallpapers.mjs [workshopDir]
 * workshopDir 默认自动探测常见 Steam 库路径。
 */
import { readdir, readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { homedir } from "node:os";

const CANDIDATES = [
  "C:/Program Files (x86)/Steam/steamapps/workshop/content/431960",
  "D:/Steam/steamapps/workshop/content/431960",
  "D:/SteamLibrary/steamapps/workshop/content/431960",
  "E:/SteamLibrary/steamapps/workshop/content/431960",
  path.join(homedir(), "AppData/Roaming/Steam/steamapps/workshop/content/431960"),
];

const dir = process.argv[2] ?? CANDIDATES.find((d) => existsSync(d));
if (!dir || !existsSync(dir)) {
  console.error("未找到 Wallpaper Engine 工坊目录，请把路径作为参数传入：");
  console.error('  node scripts/scan-wallpapers.mjs "<steamapps>/workshop/content/431960"');
  process.exit(1);
}

const ids = await readdir(dir);
const rows = [];

for (const id of ids) {
  const itemDir = path.join(dir, id);
  let files;
  try {
    files = await readdir(itemDir, { recursive: true });
  } catch {
    continue;
  }
  const lower = files.map((f) => f.toLowerCase());
  let title = id;
  const projectFile = files.find((f) => f.toLowerCase() === "project.json");
  if (projectFile) {
    try {
      title = JSON.parse(await readFile(path.join(itemDir, projectFile), "utf8")).title ?? id;
    } catch {
      // 读取失败就用 id 当标题
    }
  }
  const has = (pred) => lower.some(pred);
  const type = has((f) => f.endsWith("index.html"))
    ? "web"
    : has((f) => f.endsWith(".mp4") || f.endsWith(".webm"))
      ? "video"
      : has((f) => f.endsWith(".exe"))
        ? "app"
        : "scene";
  const media = files.find((f) => /\.(mp4|webm)$/i.test(f));
  rows.push({ id, title, type, file: type === "video" ? (media ?? "—") : type === "web" ? "index.html" : "—" });
}

rows.sort((a, b) => (a.type === b.type ? a.title.localeCompare(b.title) : a.type.localeCompare(b.type)));
console.log(`共 ${rows.length} 个工坊壁纸（${dir}）\n`);
for (const r of rows) {
  console.log(`[${r.type.padEnd(5)}] ${r.title}`);
  console.log(`        id=${r.id}  文件=${r.file}`);
}
console.log("\nweb / video 类型可直接上传使用；scene / app 浏览器不支持。");
