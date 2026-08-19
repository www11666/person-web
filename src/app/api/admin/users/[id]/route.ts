import type { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { z } from "zod";
import { ok, fail, requireAdmin, handleApiError, readJsonBody } from "@/lib/api";

const roleSchema = z.enum(["ADMIN", "USER"]);

/** 修改用户角色（仅 ADMIN） */
export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  const session = await requireAdmin();
  if (!session) return fail("无权限", 403);

  try {
    if (params.id === session.user.id) {
      return fail("不能修改自己的角色", 400);
    }
    const bodyResult = await readJsonBody(request);
    if (!bodyResult.ok) return bodyResult.response;
    const parsed = roleSchema.safeParse((bodyResult.data as { role?: string }).role);
    if (!parsed.success) return fail("角色参数错误", 400);

    const user = await prisma.user.update({
      where: { id: params.id },
      data: { role: parsed.data },
      select: { id: true, username: true, name: true, role: true },
    });
    return ok(user);
  } catch (error) {
    return handleApiError(error);
  }
}

/** 删除用户及其全部内容（仅 ADMIN） */
export async function DELETE(_request: Request, { params }: { params: { id: string } }) {
  const session = await requireAdmin();
  if (!session) return fail("无权限", 403);

  try {
    if (params.id === session.user.id) {
      return fail("不能删除自己", 400);
    }
    // 保留至少一个 ADMIN
    const adminCount = await prisma.user.count({ where: { role: "ADMIN" } });
    const target = await prisma.user.findUnique({ where: { id: params.id }, select: { role: true } });
    if (!target) return fail("用户不存在", 404);
    if (target.role === "ADMIN" && adminCount <= 1) {
      return fail("系统至少保留一个管理员", 400);
    }
    // 级联删除：先删内容再删用户
    await prisma.$transaction([
      prisma.comment.deleteMany({ where: { post: { authorId: params.id } } }),
      prisma.postTag.deleteMany({ where: { post: { authorId: params.id } } }),
      prisma.post.deleteMany({ where: { authorId: params.id } }),
      prisma.category.deleteMany({ where: { userId: params.id } }),
      prisma.tag.deleteMany({ where: { userId: params.id } }),
      prisma.project.deleteMany({ where: { userId: params.id } }),
      prisma.note.deleteMany({ where: { userId: params.id } }),
      prisma.friend.deleteMany({ where: { userId: params.id } }),
      prisma.user.delete({ where: { id: params.id } }),
    ]);
    return ok({ id: params.id });
  } catch (error) {
    return handleApiError(error);
  }
}
