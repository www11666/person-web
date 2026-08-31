import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { ok, fail, requireUser } from "@/lib/api";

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

    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return fail("请选择要上传的图片文件", 400);
    }

    if (file.size > MAX_SIZE) {
      return fail("图片文件不能超过 10MB", 400);
    }

    let bytes = Buffer.from(await file.arrayBuffer());
    const extension = detectImageType(bytes);
    if (extension === "svg") {
      let svgContent = bytes.toString("utf8");
      // Remove script tags and their content
      svgContent = svgContent.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "");
      // Remove on* event handlers
      svgContent = svgContent.replace(/\s+on\w+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "");
      // Remove javascript: protocol references
      svgContent = svgContent.replace(/javascript\s*:/gi, "");
      bytes = Buffer.from(svgContent, "utf8");
    }
    if (!extension) {
      return fail("仅支持 JPG / PNG / WebP / GIF / SVG 格式的图片", 400);
    }

    const filename = `${Date.now()}-${randomUUID()}.${extension}`;
    const uploadDir = path.join(process.cwd(), "public", "uploads", userId, "images");
    const filePath = path.join(uploadDir, filename);

    await mkdir(uploadDir, { recursive: true });
    await writeFile(filePath, bytes);

    return ok({ url: `/uploads/${userId}/images/${filename}`, filename }, { status: 201 });
  } catch (error) {
    console.error("图片上传失败：", error);
    return fail("上传失败，请稍后重试", 500);
  }
}
