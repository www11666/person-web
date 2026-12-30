import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";

/**
 * 壁纸文件沙箱路由：/api/wallpaper-file/{userId}/wallpapers/{folderId}/{...file}
 *
 * 网页壁纸是第三方任意 JS，因此其文件**不放进 public/**（避免同源直链绕过 iframe
 * 沙箱），而是存到 storage/ 下，仅经此路由提供，并强制附加 CSP sandbox 响应头——
 * 即使有人直接在浏览器打开壁纸 URL，该文档也在 opaque origin 中运行，
 * 触不到主站 Cookie / localStorage。
 */

const BASE_DIR = path.join(process.cwd(), "storage", "uploads");

const CONTENT_TYPES: Record<string, string> = {
  html: "text/html; charset=utf-8",
  css: "text/css; charset=utf-8",
  js: "text/javascript; charset=utf-8",
  mjs: "text/javascript; charset=utf-8",
  json: "application/json; charset=utf-8",
  svg: "image/svg+xml",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  mp3: "audio/mpeg",
  mp4: "video/mp4",
  webm: "video/webm",
  woff: "font/woff",
  woff2: "font/woff2",
  ttf: "font/ttf",
  otf: "font/otf",
  txt: "text/plain; charset=utf-8",
};

/** 每段路径必须是非空普通段（禁 ..、禁绝对路径、禁分隔符） */
function isSafeSegment(segment: string): boolean {
  return segment.length > 0 && segment !== "." && segment !== ".." && !/[/\\]/.test(segment);
}

export async function GET(
  _request: Request,
  { params: routeParams }: { params: Promise<{ path: string[] }> }
) {
  const params = await routeParams;
  const segments = params.path ?? [];

  // 形状固定：{userId}/wallpapers/{folderId}/{...file}
  if (segments.length < 3 || segments[1] !== "wallpapers") {
    return new NextResponse(null, { status: 404 });
  }
  if (!segments.every(isSafeSegment)) {
    return new NextResponse(null, { status: 400 });
  }

  const target = path.join(BASE_DIR, ...segments);
  // 双保险：解析后仍必须落在 storage/uploads 之内
  if (!path.resolve(target).startsWith(path.resolve(BASE_DIR) + path.sep)) {
    return new NextResponse(null, { status: 400 });
  }

  try {
    const info = await stat(target);
    if (!info.isFile()) return new NextResponse(null, { status: 404 });
    const data = await readFile(target);
    const ext = path.extname(target).slice(1).toLowerCase();
    return new NextResponse(data, {
      status: 200,
      headers: {
        "Content-Type": CONTENT_TYPES[ext] ?? "application/octet-stream",
        "Content-Length": String(info.size),
        // 沙箱兜底：绕过 iframe 直接访问也强制 opaque origin
        "Content-Security-Policy": "sandbox allow-scripts",
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "public, max-age=86400",
      },
    });
  } catch {
    return new NextResponse(null, { status: 404 });
  }
}
