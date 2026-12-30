import { storeUpload } from "@/lib/store-upload";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import { ok, fail, requireUser, readUploadForm } from "@/lib/api";

const MAX_SIZE = 50 * 1024 * 1024; // 50MB
const MAX_BODY_SIZE = MAX_SIZE + 1024 * 1024;

/** 音频魔数签名检测 */
const AUDIO_SIGNATURES: Array<{
  ext: string;
  match: (buf: Buffer) => boolean;
}> = [
  {
    ext: "mp3",
    match: (b) =>
      b.length >= 3 &&
      ((b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33) || // ID3
        (b[0] === 0xff && (b[1] & 0xe0) === 0xe0)),          // FF FB/F3/F2
  },
  {
    ext: "wav",
    match: (b) =>
      b.length >= 12 &&
      b.subarray(0, 4).toString("ascii") === "RIFF" &&
      b.subarray(8, 12).toString("ascii") === "WAVE",
  },
  {
    ext: "ogg",
    match: (b) =>
      b.length >= 4 &&
      b.subarray(0, 4).toString("ascii") === "OggS",
  },
  {
    ext: "flac",
    match: (b) =>
      b.length >= 4 &&
      b.subarray(0, 4).toString("ascii") === "fLaC",
  },
];

function detectAudioType(buf: Buffer): string | null {
  for (const sig of AUDIO_SIGNATURES) {
    if (sig.match(buf)) return sig.ext;
  }
  return null;
}

export async function POST(request: Request) {
  const session = await requireUser();
  if (!session) return fail("未登录", 401);
  const userId = session.user?.id;
  if (!userId) return fail("登录状态异常，请重新登录", 401);

  try {
    const contentLength = Number(request.headers.get("content-length") ?? "0");
    if (contentLength > MAX_BODY_SIZE) {
      return fail("音频文件不能超过 50MB", 413);
    }

    const upload = await readUploadForm(request, MAX_BODY_SIZE);
    if (!upload.ok) return upload.response;
    const formData = upload.data;
    const file = formData.get("file");
    if (!file || typeof file === "string") {
      return fail("请选择要上传的音频文件", 400);
    }

    if (file.size > MAX_SIZE) {
      return fail("音频文件不能超过 50MB", 400);
    }

    const bytes = Buffer.from(await file.arrayBuffer());
    const extension = detectAudioType(bytes);
    if (!extension) {
      return fail("仅支持 MP3 / WAV / OGG / FLAC 格式的音频", 400);
    }

    const filename = `${createHash("sha256").update(bytes).digest("hex")}.${extension}`;
    const uploadDir = path.join(process.cwd(), "public", "uploads", userId, "audio");
    const filePath = path.join(uploadDir, filename);

    await mkdir(uploadDir, { recursive: true });
    const duplicate = await storeUpload(filePath, bytes);

    return ok({ url: `/uploads/${userId}/audio/${filename}`, filename, duplicate }, { status: 201 });
  } catch (error) {
    console.error("音频上传失败：", error);
    return fail("上传失败，请稍后重试", 500);
  }
}
