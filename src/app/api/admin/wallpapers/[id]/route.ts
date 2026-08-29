import { rm, unlink } from "node:fs/promises";
import path from "node:path";
import { prisma } from "@/lib/prisma";
import { wallpaperUpdateSchema } from "@/lib/validators";
import { ok, fail, requireUser, handleApiError, readJsonBody } from "@/lib/api";

/**
 * 仅允许操作本用户的壁纸/上传文件，返回磁盘绝对路径：
 *  - /uploads/{userId}/…                      → public/uploads（视频等静态文件）
 *  - /api/wallpaper-file/{userId}/wallpapers/… → storage/uploads（网页壁纸，非公开目录）
 */
function resolveOwnedUploadPath(urlPath: string, userId: string): string | null {
  const publicPrefix = `/uploads/${userId}/`;
  const sandboxPrefix = `/api/wallpaper-file/${userId}/`;
  if (urlPath.startsWith(publicPrefix)) {
    return joinOwned(path.join(process.cwd(), "public", "uploads", userId), urlPath.slice(publicPrefix.length), userId);
  }
  if (urlPath.startsWith(sandboxPrefix)) {
    return joinOwned(path.join(process.cwd(), "storage", "uploads", userId), urlPath.slice(sandboxPrefix.length), userId);
  }
  return null;
}

/** 拼接并校验目标仍锁定在该用户目录之下 */
function joinOwned(base: string, relative: string, userId: string): string | null {
  if (!relative || relative.includes("\0")) return null;
  if (!userId || /[/\\]|\.\./.test(userId)) return null;
  const target = path.join(base, relative);
  if (!target.startsWith(base + path.sep)) return null;
  return target;
}

/** 更新壁纸（启用切换 / 改名 / 换封面） */
export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  const session = await requireUser();
  if (!session) return fail("未登录", 401);
  try {
    const bodyResult = await readJsonBody(request);
    if (!bodyResult.ok) return bodyResult.response;

    const parsed = wallpaperUpdateSchema.safeParse(bodyResult.data);
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "参数错误", 400);

    const owned = await prisma.wallpaper.findFirst({
      where:
        session.user.role === "ADMIN"
          ? { id: params.id }
          : { id: params.id, userId: session.user.id },
    });
    if (!owned) return fail("壁纸不存在", 404);

    // 启用 = 独占：事务内先全停再启用
    if (parsed.data.enabled === true) {
      const [, enabled] = await prisma.$transaction([
        prisma.wallpaper.updateMany({
          where: { userId: owned.userId },
          data: { enabled: false },
        }),
        prisma.wallpaper.update({ where: { id: owned.id }, data: { enabled: true } }),
      ]);
      return ok(enabled);
    }

    const wallpaper = await prisma.wallpaper.update({
      where: { id: owned.id },
      data: {
        ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
        ...(parsed.data.poster !== undefined ? { poster: parsed.data.poster || null } : {}),
      },
    });
    return ok(wallpaper);
  } catch (error) {
    return handleApiError(error);
  }
}

/** 删除壁纸（含文件清理，best-effort） */
export async function DELETE(_request: Request, { params }: { params: { id: string } }) {
  const session = await requireUser();
  if (!session) return fail("未登录", 401);
  try {
    const where =
      session.user.role === "ADMIN"
        ? { id: params.id }
        : { id: params.id, userId: session.user.id };
    const owned = await prisma.wallpaper.findFirst({ where });
    if (!owned) return fail("壁纸不存在", 404);

    const target = resolveOwnedUploadPath(owned.src, owned.userId);
    if (target) {
      // web 壁纸 src 指向 …/index.html → 删其所在目录；video → 删单个文件
      const cleanup =
        owned.type === "web"
          ? rm(path.dirname(target), { recursive: true, force: true })
          : unlink(target);
      await cleanup.catch((e) => console.error("壁纸文件清理失败：", e));
    }

    await prisma.wallpaper.deleteMany({ where });
    return ok({ id: params.id });
  } catch (error) {
    return handleApiError(error);
  }
}
