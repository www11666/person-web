import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { boundedBody } from "@/lib/bounded-body";
import { fail, ok, requireUser, readJsonBody } from "@/lib/api";

const GLM_ENDPOINT = "https://open.bigmodel.cn/api/paas/v4/chat/completions";
const GLM_MODEL = "glm-4v-flash";
const MAX_REMOTE_SIZE = 10 * 1024 * 1024; // 10MB
const REQUEST_TIMEOUT = 30_000;

const PROMPT =
  "请为这张照片写一句中文描述，用作相册图注：不超过 20 个字，准确、具体，语言干净有画面感。不要出现「照片」「图片」等字眼，不要解释。只返回这句话本身，结尾不加句号。";

/** 内网/本机地址过滤，避免服务端请求被引向内网 */
function isPrivateHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (host === "localhost" || host === "::1" || host.endsWith(".local")) return true;
  if (/^127\./.test(host) || /^10\./.test(host) || /^192\.168\./.test(host)) return true;
  if (/^169\.254\./.test(host)) return true;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(host)) return true;
  return false;
}

/** 统一取图并压成 ≤1024px 的 JPEG，返回 base64 data URL（兼容 GLM 不支持的 GIF/SVG 等格式） */
async function toJpegDataUrl(src: string): Promise<string> {
  let buffer: Buffer;
  if (src.startsWith("/uploads/")) {
    if (src.includes("..")) throw new Error("BAD_SRC");
    const file = path.join(process.cwd(), "public", src);
    if ((await stat(file)).size > MAX_REMOTE_SIZE) throw new Error("TOO_LARGE");
    buffer = await readFile(file);
  } else {
    let url: URL;
    try {
      url = new URL(src);
    } catch {
      throw new Error("BAD_SRC");
    }
    if ((url.protocol !== "http:" && url.protocol !== "https:") || isPrivateHost(url.hostname)) {
      throw new Error("BAD_SRC");
    }
    const allowed = (process.env.AI_IMAGE_HOSTS ?? "").split(",").map(host => host.trim().toLowerCase());
    if (url.protocol !== "https:" || url.username || url.password || url.port || !allowed.includes(url.hostname)) throw new Error("UNTRUSTED_HOST");
    const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(REQUEST_TIMEOUT) });
    if (!response.ok) throw new Error("FETCH_FAILED");
    const contentType = response.headers.get("content-type") ?? "";
    if (!contentType.startsWith("image/")) throw new Error("NOT_IMAGE");
    const bytes = await boundedBody(response, MAX_REMOTE_SIZE);
    if (!bytes) throw new Error("TOO_LARGE");
    buffer = bytes;
  }
  const jpeg = await sharp(buffer, { limitInputPixels: 40_000_000 })
    .rotate() // 按 EXIF 摆正方向
    .resize({ width: 1024, height: 1024, fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 80 })
    .toBuffer();
  return `data:image/jpeg;base64,${jpeg.toString("base64")}`;
}

interface GlmResponse {
  choices?: Array<{ message?: { content?: string } }>;
  error?: { message?: string };
}

/** 调智谱 GLM-4V 生成一句图注 */
async function generateDescription(dataUrl: string): Promise<string> {
  const apiKey = process.env.ZHIPU_API_KEY;
  if (!apiKey) throw new Error("AI_NOT_CONFIGURED");

  const response = await fetch(GLM_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: GLM_MODEL,
      messages: [
        {
          role: "user",
          content: [
            { type: "image_url", image_url: { url: dataUrl } },
            { type: "text", text: PROMPT },
          ],
        },
      ],
    }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT),
  });

  const result = (await response.json()) as GlmResponse;
  if (!response.ok) {
    console.error("GLM 图片描述调用失败：", result.error?.message ?? response.status);
    throw new Error("AI_FAILED");
  }
  const description = (result.choices?.[0]?.message?.content ?? "")
    .replace(/^["'「『\s]+|["'」』。\s]+$/g, "")
    .trim();
  if (!description) throw new Error("AI_EMPTY");
  // 与 photoSchema 的 alt 上限保持一致
  return description.slice(0, 100);
}

export async function POST(request: Request) {
  const session = await requireUser();
  if (!session) return fail("未登录", 401);

  try {
    const result = await readJsonBody(request);
    if (!result.ok) return result.response;
    const body = result.data as { src?: string } | null;
    const src = typeof body?.src === "string" ? body.src.trim() : "";
    if (!src) return fail("缺少图片地址", 400);

    if (!process.env.ZHIPU_API_KEY) return fail("AI 服务未配置，请手动填写描述", 503);
    const dataUrl = await toJpegDataUrl(src);
    const description = await generateDescription(dataUrl);
    return ok({ description });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    if (code === "UNTRUSTED_HOST") return fail("请上传图片后生成图注，或配置受信任的图片域名", 400);
    if (code === "BAD_SRC") return fail("图片地址无效", 400);
    if (code === "NOT_IMAGE") return fail("该地址不是图片", 400);
    if (code === "TOO_LARGE") return fail("图片文件过大", 400);
    if (code === "AI_NOT_CONFIGURED") return fail("AI 服务未配置，请手动填写描述", 503);
    console.error("生成图片描述失败：", error);
    return fail("AI 识别失败，请手动填写", 502);
  }
}
