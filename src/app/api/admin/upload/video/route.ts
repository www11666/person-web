import { mkdir, rm } from "node:fs/promises";
import { createWriteStream, type WriteStream } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { ok, fail, requireUser } from "@/lib/api";

const MAX_SIZE = 200 * 1024 * 1024; // 200MB（Wallpaper Engine 视频普遍 30-100MB）

/** 视频魔数检测（首块）：mp4 = offset 4 起 "ftyp"；webm = EBML 头 1A 45 DF A3 */
function detectVideoType(chunk: Buffer): string | null {
  if (chunk.length >= 8 && chunk.subarray(4, 8).toString("ascii") === "ftyp") return "mp4";
  if (
    chunk.length >= 4 &&
    chunk[0] === 0x1a && chunk[1] === 0x45 && chunk[2] === 0xdf && chunk[3] === 0xa3
  ) {
    return "webm";
  }
  return null;
}

export async function POST(request: Request) {
  const session = await requireUser();
  if (!session) return fail("未登录", 401);
  const userId = session.user?.id;
  if (!userId) return fail("登录状态异常，请重新登录", 401);

  // Content-Length 预检（实际大小以流式累计为准）
  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (contentLength > MAX_SIZE + 1024 * 1024) {
    return fail("视频文件不能超过 200MB", 413);
  }
  if (!request.body) return fail("请选择要上传的视频文件", 400);

  let stream: WriteStream | null = null;
  let filePath = "";

  try {
    // 大文件流式写盘：不走 formData 全量缓冲，避免 200MB 内存尖峰
    const reader = request.body.getReader();
    let extension: string | null = null;
    let received = 0;

    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = Buffer.from(value);

      if (!stream) {
        extension = detectVideoType(chunk);
        if (!extension) {
          await reader.cancel();
          return fail("仅支持 MP4 / WebM 格式的视频", 400);
        }
        const filename = `${Date.now()}-${randomUUID()}.${extension}`;
        const uploadDir = path.join(process.cwd(), "public", "uploads", userId, "videos");
        filePath = path.join(uploadDir, filename);
        await mkdir(uploadDir, { recursive: true });
        stream = createWriteStream(filePath);
      }

      received += chunk.length;
      if (received > MAX_SIZE) {
        await reader.cancel();
        return fail("视频文件不能超过 200MB", 413);
      }
      if (!stream.write(chunk)) {
        await new Promise<void>((resolve) => stream!.once("drain", resolve));
      }
    }

    if (!stream) return fail("请选择要上传的视频文件", 400);

    await new Promise<void>((resolve, reject) => {
      stream!.on("error", reject);
      stream!.end(() => resolve());
    });

    const filename = path.basename(filePath);
    return ok({ url: `/uploads/${userId}/videos/${filename}`, filename }, { status: 201 });
  } catch (error) {
    console.error("视频上传失败：", error);
    return fail("上传失败，请稍后重试", 500);
  } finally {
    // 失败路径清理半成品：流未正常写完即销毁并删除文件
    if (stream && !stream.writableFinished) {
      stream.destroy();
      await rm(filePath, { force: true }).catch(() => {});
    }
  }
}
