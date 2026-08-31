import type { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { profileSchema } from "@/lib/validators";
import { parseSocialLinks, serializeSocialLinks } from "@/lib/utils";
import { ok, fail, requireUser, handleApiError, readJsonBody } from "@/lib/api";

/** 读取当前登录用户个人资料 */
export async function GET() {
  const session = await requireUser();
  if (!session) return fail("未登录", 401);

  try {
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        name: true,
        avatar: true,
        bio: true,
        profession: true,
        personaTag: true,
        socialLinks: true,
      },
    });
    if (!user) return fail("用户不存在", 404);
    return ok({ ...user, socialLinks: parseSocialLinks(user.socialLinks) });
  } catch (error) {
    return handleApiError(error);
  }
}

/** 更新当前登录用户个人资料 */
export async function PUT(request: NextRequest) {
  const session = await requireUser();
  if (!session) return fail("未登录", 401);

  try {
    const bodyResult = await readJsonBody(request);
    if (!bodyResult.ok) return bodyResult.response;

    const parsed = profileSchema.safeParse(bodyResult.data);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "参数错误", 400);
    }

    const data = parsed.data;
    const user = await prisma.user.update({
      where: { id: session.user.id },
      data: {
        name: data.name,
        avatar: data.avatar || null,
        bio: data.bio || null,
        profession: data.profession || null,
        personaTag: data.personaTag || null,
        socialLinks: serializeSocialLinks(data.socialLinks),
      },
      select: {
        name: true,
        avatar: true,
        bio: true,
        profession: true,
        personaTag: true,
        socialLinks: true,
      },
    });
    return ok({ ...user, socialLinks: parseSocialLinks(user.socialLinks) });
  } catch (error) {
    return handleApiError(error);
  }
}
