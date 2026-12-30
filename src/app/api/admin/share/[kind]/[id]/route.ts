import { prisma } from "@/lib/prisma";
import { fail, handleApiError, ok, readJsonBody, requireUser } from "@/lib/api";

export async function PUT(request: Request, { params: routeParams }: { params: Promise<{ kind: string; id: string }> }) {
  const params = await routeParams;
  const session = await requireUser();
  if (!session) return fail("请先登录", 401);
  const body = await readJsonBody(request);
  if (!body.ok) return body.response;
  const data = body.data;
  if (!data || typeof data !== "object" || !("enabled" in data) || typeof data.enabled !== "boolean") {
    return fail("请选择是否开启分享");
  }
  const { kind, id } = params;
  const userId = session.user.id;
  const enabled = data.enabled;
  try {
    return await prisma.$transaction(async tx => {
      let target: { postId: string } | { projectId: string } | { noteId: string };
      if (kind === "post") {
        const post = await tx.post.findFirst({ where: { id, authorId: userId }, select: { status: true, publishedAt: true } });
        if (!post) return fail("内容不存在", 404);
        if (enabled && (post.status !== "PUBLISHED" || !post.publishedAt || post.publishedAt > new Date())) {
          return fail("请在内容发布后开启分享", 409);
        }
        target = { postId: id };
      } else if (kind === "project") {
        if (!await tx.project.findFirst({ where: { id, userId }, select: { id: true } })) return fail("内容不存在", 404);
        target = { projectId: id };
      } else if (kind === "note") {
        if (!await tx.note.findFirst({ where: { id, userId }, select: { id: true } })) return fail("内容不存在", 404);
        target = { noteId: id };
      } else {
        return fail("内容类型不存在", 404);
      }
      if (!enabled) {
        await tx.publicShare.deleteMany({ where: target });
        return ok({ path: null });
      }
      const share = await tx.publicShare.upsert({ where: target, create: target, update: {}, select: { token: true } });
      return ok({ path: `/share/${share.token}` });
    }, { isolationLevel: "Serializable" });
  } catch (error) {
    return handleApiError(error);
  }
}
