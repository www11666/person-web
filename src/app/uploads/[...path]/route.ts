import { createReadStream } from "node:fs";
import { realpath, stat } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";

export const dynamic = "force-dynamic";

const uploadRoot = path.join(process.cwd(), "public", "uploads");
const mediaTypes: Readonly<Record<string, string>> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".ico": "image/x-icon",
  ".svg": "image/svg+xml",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".ogg": "audio/ogg",
  ".flac": "audio/flac",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
};

function readRange(header: string | null, size: number) {
  const match = header?.match(/^bytes=(\d*)-(\d*)$/i);
  if (!match) return null;
  const [, first, last] = match;
  if (!first && !last) return null;

  const start = first ? Number(first) : Math.max(0, size - Number(last));
  const end = first && last ? Math.min(size - 1, Number(last)) : size - 1;
  return start <= end ? { start, end } : "unsatisfiable";
}

type RouteContext = { params: Promise<{ path: string[] }> };

// Next's production static index only sees files present when the server starts.
// This route streams new files at the same URL, with byte ranges for media seeking.
async function serve(request: Request, { params }: RouteContext) {
  const { path: segments } = await params;
  if (segments.some(segment => !segment || segment.startsWith(".") || /[\\/:\0]/.test(segment))) {
    return new Response(null, { status: 404 });
  }

  const extension = path.extname(segments.at(-1) ?? "").toLowerCase();
  const type = mediaTypes[extension];
  if (!type) return new Response(null, { status: 404 });

  let target: string;
  let size: number;
  try {
    const root = await realpath(uploadRoot);
    target = await realpath(path.join(root, ...segments));
    if (!target.startsWith(root + path.sep) || path.extname(target).toLowerCase() !== extension) {
      return new Response(null, { status: 404 });
    }
    const info = await stat(target);
    if (!info.isFile()) return new Response(null, { status: 404 });
    size = info.size;
  } catch {
    return new Response(null, { status: 404 });
  }

  const headers = new Headers({
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, max-age=0, must-revalidate",
    "Content-Type": type,
    "X-Content-Type-Options": "nosniff",
  });
  if (extension === ".svg") headers.set("Content-Security-Policy", "sandbox");

  const head = request.method === "HEAD";
  const range = head || request.headers.has("If-Range") ? null : readRange(request.headers.get("Range"), size);
  if (range === "unsatisfiable") {
    headers.set("Content-Range", `bytes */${size}`);
    return new Response(null, { status: 416, headers });
  }
  if (range) headers.set("Content-Range", `bytes ${range.start}-${range.end}/${size}`);
  headers.set("Content-Length", String(range ? range.end - range.start + 1 : size));

  const body = head ? null : Readable.toWeb(createReadStream(target, range ?? undefined)) as ReadableStream<Uint8Array>;
  return new Response(body, { status: range ? 206 : 200, headers });
}

export { serve as GET, serve as HEAD };
