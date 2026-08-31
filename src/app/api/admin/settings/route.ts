import type { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { settingsSchema } from "@/lib/validators";
import { parseSocialLinks, serializeSocialLinks } from "@/lib/utils";
import { ok, fail, requireAdmin, handleApiError, readJsonBody } from "@/lib/api";

/** 读取站点设置（未初始化时返回默认值） */
export async function GET() {
  const session = await requireAdmin();
  if (!session) return fail("未登录", 401);

  try {
    const setting = await prisma.siteSetting.findUnique({ where: { id: "singleton" } });
    const data = setting
      ? {
          ...setting,
          socialLinks: parseSocialLinks(setting.socialLinks),
        }
      : {
          id: "singleton",
          siteTitle: "我的个人博客",
          siteDescription: "",
          authorName: "博主",
          authorBio: "",
          avatar: null,
          aboutContent: "",
          socialLinks: {},
          commentEnabled: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
    return ok(data);
  } catch (error) {
    return handleApiError(error);
  }
}

/** 更新站点设置 */
export async function PUT(request: NextRequest) {
  const session = await requireAdmin();
  if (!session) return fail("未登录", 401);

  try {
    const bodyResult = await readJsonBody(request);
    if (!bodyResult.ok) return bodyResult.response;

    const parsed = settingsSchema.safeParse(bodyResult.data);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "参数错误", 400);
    }

    const data = parsed.data;
    const setting = await prisma.siteSetting.upsert({
      where: { id: "singleton" },
      update: {
        siteTitle: data.siteTitle,
        siteDescription: data.siteDescription,
        authorName: data.authorName,
        authorBio: data.authorBio,
        avatar: data.avatar || null,
        aboutContent: data.aboutContent,
        socialLinks: serializeSocialLinks(data.socialLinks),
        commentEnabled: data.commentEnabled,
      },
      create: {
        id: "singleton",
        siteTitle: data.siteTitle,
        siteDescription: data.siteDescription,
        authorName: data.authorName,
        authorBio: data.authorBio,
        avatar: data.avatar || null,
        aboutContent: data.aboutContent,
        socialLinks: serializeSocialLinks(data.socialLinks),
        commentEnabled: data.commentEnabled,
      },
    });

    return ok({ ...setting, socialLinks: parseSocialLinks(setting.socialLinks) });
  } catch (error) {
    return handleApiError(error);
  }
}
