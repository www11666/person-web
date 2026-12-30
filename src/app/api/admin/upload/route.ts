import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { ok, fail, requireUser, readUploadForm } from "@/lib/api";

const MAX_SIZE = 5 * 1024 * 1024; // 5MB
// 预留 form-data 边界等开销的宽松上限，用于 Content-Length 预检
const MAX_BODY_SIZE = MAX_SIZE + 1024 * 1024;

/** 图片魔数签名：通过文件真实内容判断类型，而非客户端可控的 MIME/扩展名 */
const IMAGE_SIGNATURES: Array<{
  ext: string;
  match: (buf: Buffer) => boolean;
}> = [
  { ext: "jpg", match: (b) => b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  {
    ext: "png",
    match: (b) =>
      b.length >= 8 &&
      b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  },
  {
    ext: "gif",
    match: (b) =>
      b.length >= 6 &&
      (b.subarray(0, 6).toString("ascii") === "GIF87a" ||
        b.subarray(0, 6).toString("ascii") === "GIF89a"),
  },
  {
    ext: "webp",
    match: (b) =>
      b.length >= 12 &&
      b.subarray(0, 4).toString("ascii") === "RIFF" &&
      b.subarray(8, 12).toString("ascii") === "WEBP",
  },
];

/** 根据魔数检测图片类型，未命中返回 null */
function detectImageType(buf: Buffer): string | null {
  for (const signature of IMAGE_SIGNATURES) {
    if (signature.match(buf)) return signature.ext;
  }
  return null;
}

/** 封面图上传：校验文件真实类型（魔数）与大小，保存到 public/uploads */
export async function POST(request: Request) {
  const session = await requireUser();
  if (!session) return fail("未登录", 401);
  const userId = session.user?.id;
  if (!userId) return fail("登录状态异常，请重新登录", 401);

  try {
    // 先按 Content-Length 做粗校验，避免超大请求体被 formData 整体读入内存
    const contentLength = Number(request.headers.get("content-length") ?? "0");
    if (contentLength > MAX_BODY_SIZE) {
      return fail("图片大小不能超过 5MB", 413);
    }

    const upload = await readUploadForm(request, MAX_BODY_SIZE);
    if (!upload.ok) return upload.response;
    const formData = upload.data;
    const file = formData.get("file");
    if (!file || typeof file === "string") {
      return fail("请选择要上传的图片文件", 400);
    }

    if (file.size > MAX_SIZE) {
      return fail("图片大小不能超过 5MB", 400);
    }

    const bytes = Buffer.from(await file.arrayBuffer());
    const extension = detectImageType(bytes);
    if (!extension) {
      return fail("仅支持 JPG / PNG / GIF / WebP 格式的图片", 400);
    }

    const filename = `${Date.now()}-${randomUUID()}.${extension}`;
    const uploadDir = path.join(process.cwd(), "public", "uploads", userId);
    const filePath = path.join(uploadDir, filename);

    await mkdir(uploadDir, { recursive: true });
    await writeFile(filePath, bytes);

    return ok({ url: `/uploads/${userId}/${filename}`, filename }, { status: 201 });
  } catch (error) {
    console.error("封面上传失败：", error);
    return fail("上传失败，请稍后重试", 500);
  }
}
