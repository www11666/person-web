import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import AdmZip from "adm-zip";
import { ok, fail, requireUser, readUploadForm } from "@/lib/api";
import { resolveRootPrefix, safeEntryPath } from "@/lib/wallpaper-zip";

const MAX_ZIP_SIZE = 100 * 1024 * 1024; // 压缩包上限
const MAX_UNPACKED_SIZE = 300 * 1024 * 1024; // 解压累计上限（zip 炸弹防护）

export async function POST(request: Request) {
  const session = await requireUser();
  if (!session) return fail("未登录", 401);
  const userId = session.user?.id;
  if (!userId) return fail("登录状态异常，请重新登录", 401);

  try {
    const contentLength = Number(request.headers.get("content-length") ?? "0");
    if (contentLength > MAX_ZIP_SIZE + 1024 * 1024) {
      return fail("压缩包不能超过 100MB", 413);
    }

    const upload = await readUploadForm(request, MAX_ZIP_SIZE + 1024 * 1024);
    if (!upload.ok) return upload.response;
    const formData = upload.data;
    const file = formData.get("file");
    if (!file || typeof file === "string") return fail("请选择要上传的 zip 压缩包", 400);
    if (file.size > MAX_ZIP_SIZE) return fail("压缩包不能超过 100MB", 400);

    const bytes = Buffer.from(await file.arrayBuffer());
    // zip 魔数 PK\x03\x04（兼容空 zip PK\x05\x06）
    const isZip =
      bytes.length >= 4 &&
      bytes[0] === 0x50 && bytes[1] === 0x4b &&
      (bytes[2] === 0x03 || bytes[2] === 0x05);
    if (!isZip) return fail("仅支持 zip 格式的压缩包", 400);

    const zip = new AdmZip(bytes);
    const entries = zip.getEntries();
    if (entries.length > 5000) return fail("单个壁纸包最多包含 5000 个文件和目录", 413);

    // zip-slip：任一条目路径非法即整体拒绝
    for (const entry of entries) {
      if (safeEntryPath(entry.entryName) === null) {
        return fail("压缩包内包含非法路径，已拒绝", 400);
      }
    }

    // 累计解压体积
    let totalUnpacked = 0;
    for (const entry of entries) totalUnpacked += entry.header.size;
    if (totalUnpacked > MAX_UNPACKED_SIZE) {
      return fail("压缩包解压后超过 300MB，已拒绝", 413);
    }

    // 根目录判定：根部没有 index.html 时，允许恰好一层包裹文件夹
    const prefix = resolveRootPrefix(
      entries.map((e) => ({ entryName: e.entryName, isDirectory: e.isDirectory }))
    );
    if (prefix === null) {
      const files = entries.filter(entry => !entry.isDirectory);
      if (files.some(entry => /(?:^|[/\\])scene\.pkg$/i.test(entry.entryName))) {
        return fail("这是 Wallpaper Engine 场景项目。请改用该项目的静态图片或视频版本。", 400);
      }
      if (files.some(entry => /\.exe$/i.test(entry.entryName))) {
        return fail("浏览器不能运行应用程序壁纸。请上传图片、视频或网页壁纸。", 400);
      }
      return fail(
        "压缩包中找不到 index.html：请在壁纸文件夹内全选文件（不含外层文件夹）压缩，确保 index.html 位于压缩包根部",
        400
      );
    }

    const folderId = randomUUID();
    // 壁纸是第三方任意 JS：存到 storage/（非 Web 静态目录），仅经
    // /api/wallpaper-file 沙箱路由提供，避免同源直链绕过 iframe 沙箱
    const targetRoot = path.join(process.cwd(), "storage", "uploads", userId, "wallpapers", folderId);

    try {
      for (const entry of entries) {
        if (entry.isDirectory) continue;
        const rel = safeEntryPath(entry.entryName)!;
        if (!rel.startsWith(prefix)) continue; // 包裹层外的杂项文件跳过
        const dest = path.join(targetRoot, rel.slice(prefix.length));
        if (!dest.startsWith(targetRoot + path.sep)) {
          return fail("压缩包内包含非法路径，已拒绝", 400);
        }
        await mkdir(path.dirname(dest), { recursive: true });
        await writeFile(dest, entry.getData());
      }
    } catch (error) {
      // 解包中途失败：清掉半成品目录再上抛
      await rm(targetRoot, { recursive: true, force: true }).catch(() => {});
      throw error;
    }

    return ok(
      {
        url: `/api/wallpaper-file/${userId}/wallpapers/${folderId}/index.html`,
        folder: folderId,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("网页壁纸上传失败：", error);
    return fail("上传失败，请稍后重试", 500);
  }
}
