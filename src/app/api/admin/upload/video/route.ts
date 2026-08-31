import { mkdir, rm } from "node:fs/promises";
import { createWriteStream, type WriteStream } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { ok, fail, requireUser } from "@/lib/api";

const MAX_SIZE = 200 * 1024 * 1024; // 200MB（Wallpaper Engine 视频普遍 30-100MB）

/** 文件魔数检测（首块） */
function detectMediaType(chunk: Buffer): { ext: string; type: string } | null {
  // mp4 = offset 4 起 "ftyp"
  if (chunk.length >= 8 && chunk.subarray(4, 8).toString("ascii") === "ftyp") {
    return { ext: "mp4", type: "video" };
  }
  // webm = EBML 头 1A 45 DF A3
  if (
    chunk.length >= 4 &&
    chunk[0] === 0x1a && chunk[1] === 0x45 && chunk[2] === 0xdf && chunk[3] === 0xa3
  ) {
    return { ext: "webm", type: "video" };
  }
  // gif = GIF87a or GIF89a
  if (chunk.length >= 6) {
    const head = chunk.subarray(0, 6).toString("ascii");
    if (head === "GIF87a" || head === "GIF89a") {
      return { ext: "gif", type: "gif" };
    }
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
  if (!request.body) return fail("请选择要上传的文件", 400);

  let stream: WriteStream | null = null;
  let filePath = "";

  try {
    const reader = request.body.getReader();
    let media: { ext: string; type: string } | null = null;
    let received = 0;

    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = Buffer.from(value);

      if (!stream) {
        media = detectMediaType(chunk);
        if (!media) {
          await reader.cancel();
          return fail("仅支持 MP4 / WebM / GIF 格式的文件", 400);
        }
        const filename = `${Date.now()}-${randomUUID()}.${media.ext}`;
        const uploadDir = path.join(process.cwd(), "public", "uploads", userId, "videos");
        filePath = path.join(uploadDir, filename);
        await mkdir(uploadDir, { recursive: true });
        stream = createWriteStream(filePath);
      }

      received += chunk.length;
      if (received > MAX_SIZE) {
        await reader.cancel();
        return fail("文件不能超过 200MB", 413);
      }
      if (!stream.write(chunk)) {
        await new Promise<void>((resolve) => stream!.once("drain", resolve));
      }
    }

    if (!stream) return fail("请选择要上传的文件", 400);

    await new Promise<void>((resolve, reject) => {
      stream!.on("error", reject);
      stream!.end(() => resolve());
    });

    const filename = path.basename(filePath);
    // type 一并返回：表单据此提交真实类型（UI 开关是「视频/GIF」二合一，服务端魔数才是准的）
    return ok({ url: `/uploads/${userId}/videos/${filename}`, filename, type: media!.type }, { status: 201 });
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
