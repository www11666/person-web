/**
 * 修改管理员密码
 * 解决默认口令 admin/admin123 无法修改的问题
 */
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { changePasswordSchema } from "@/lib/validators";
import { ok, fail, requireAdmin, handleApiError } from "@/lib/api";

export async function PUT(request: Request) {
  const session = await requireAdmin();
  if (!session) return fail("未登录", 401);

  try {
    const body = await request.json();
    const parsed = changePasswordSchema.safeParse(body);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "参数错误", 400);
    }

    const { currentPassword, newPassword } = parsed.data;
    const userId = session.user?.id;
    if (!userId) return fail("登录状态异常，请重新登录", 401);

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) return fail("用户不存在", 404);

    const isValid = await bcrypt.compare(currentPassword, user.password);
    if (!isValid) return fail("当前密码错误", 400);

    const passwordHash = await bcrypt.hash(newPassword, 10);
    await prisma.user.update({
      where: { id: userId },
      data: { password: passwordHash },
    });

    return ok({ updated: true });
  } catch (error) {
    return handleApiError(error);
  }
}
