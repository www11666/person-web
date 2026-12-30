import { requireUser, ok, fail, handleApiError } from "@/lib/api";
import { setContentTrashed } from "@/lib/content-trash";

export async function PATCH(_request: Request, { params: routeParams }: { params: Promise<{ kind: string; id: string }> }) {
  const params = await routeParams;
  const session = await requireUser();
  if (!session) return fail("未登录", 401);
  const { kind, id } = params;
  if (kind !== "post" && kind !== "note" && kind !== "project") return fail("内容不存在", 404);
  try {
    const restored = await setContentTrashed(kind, id, session.user.id, false);
    return restored ? ok({ id }) : fail("回收站里没有这条内容", 404);
  } catch (error) {
    return handleApiError(error);
  }
}
