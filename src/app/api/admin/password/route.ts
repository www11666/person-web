/**
 * 修改管理员密码
 * 解决默认口令 admin/admin123 无法修改的问题
 */
import { rateLimit } from "@/lib/rate-limit";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { changePasswordSchema } from "@/lib/validators";
import { ok, fail, requireUser, handleApiError, readJsonBody } from "@/lib/api";

export async function PUT(request: Request) {
  const session = await requireUser();
  if (!session) return fail("未登录", 401);

  try {
    const input = await readJsonBody(request);
    if (!input.ok) return input.response;
    const body = input.data;
    const parsed = changePasswordSchema.safeParse(body);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "参数错误", 400);
    }

    const { currentPassword, newPassword } = parsed.data;
    const userId = session.user?.id;
    if (!userId) return fail("登录状态异常，请重新登录", 401);

    if (!rateLimit("password:" + userId, 10, 15 * 60_000).allowed) return fail("尝试过多，请在 15 分钟后重试", 429);
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) return fail("用户不存在", 404);

    const isValid = await bcrypt.compare(currentPassword, user.password);
    if (!isValid) return fail("当前密码错误", 400);

    const passwordHash = await bcrypt.hash(newPassword, 10);
    const updated = await prisma.user.updateMany({
      where: { id: userId, password: user.password },
      data: { password: passwordHash },
    });

    if (!updated.count) return fail("密码已变更，请重新登录", 409);
    return ok({ updated: true });
  } catch (error) {
    return handleApiError(error);
  }
}
