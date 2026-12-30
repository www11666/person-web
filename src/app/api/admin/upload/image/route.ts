import sharp from "sharp";
import { storeUpload } from "@/lib/store-upload";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import { ok, fail, requireUser, readUploadForm } from "@/lib/api";

const MAX_SIZE = 10 * 1024 * 1024; // 10MB
const MAX_BODY_SIZE = MAX_SIZE + 1024 * 1024;

/** 图片魔数签名检测 */
const IMAGE_SIGNATURES: Array<{
  ext: string;
  match: (buf: Buffer) => boolean;
}> = [
  {
    ext: "jpg",
    match: (b) => b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  },
  {
    ext: "png",
    match: (b) =>
      b.length >= 8 &&
      b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 &&
      b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a,
  },
  {
    ext: "webp",
    match: (b) =>
      b.length >= 12 &&
      b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 &&
      b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50,
  },
  {
    ext: "gif",
    match: (b) =>
      b.length >= 6 &&
      b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38 &&
      (b[4] === 0x37 || b[4] === 0x39) && b[5] === 0x61,
  },
  {
    ext: "svg",
    match: (b) => {
      const head = b.subarray(0, 256).toString("utf8").trim().toLowerCase();
      return head.startsWith("<svg");
    },
  },
];

function detectImageType(buf: Buffer): string | null {
  for (const sig of IMAGE_SIGNATURES) {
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
      return fail("图片文件不能超过 10MB", 413);
    }

    const upload = await readUploadForm(request, MAX_BODY_SIZE);
    if (!upload.ok) return upload.response;
    const formData = upload.data;
    const file = formData.get("file");
    if (!file || typeof file === "string") {
      return fail("请选择要上传的图片文件", 400);
    }

    if (file.size > MAX_SIZE) {
      return fail("图片文件不能超过 10MB", 400);
    }

    let bytes = Buffer.from(await file.arrayBuffer());
    let extension = detectImageType(bytes);
    if (extension === "svg") {
      try {
        bytes = await sharp(bytes, { limitInputPixels: 25_000_000 }).png().toBuffer();
        extension = "png";
      } catch {
        return fail("SVG 无法转换为安全图片，请上传 PNG 或 JPG", 400);
      }
    }
    if (!extension) {
      return fail("仅支持 JPG / PNG / WebP / GIF / SVG 格式的图片", 400);
    }

    if (bytes.length > MAX_SIZE) return fail("转换后的图片超过 10MB", 413);
    const filename = `${createHash("sha256").update(bytes).digest("hex")}.${extension}`;
    const uploadDir = path.join(process.cwd(), "public", "uploads", userId, "images");
    const filePath = path.join(uploadDir, filename);

    await mkdir(uploadDir, { recursive: true });
    const duplicate = await storeUpload(filePath, bytes);

    return ok({ url: `/uploads/${userId}/images/${filename}`, filename, duplicate }, { status: 201 });
  } catch (error) {
    console.error("图片上传失败：", error);
    return fail("上传失败，请稍后重试", 500);
  }
}
