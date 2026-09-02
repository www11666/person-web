import { ok, fail, requireAdmin, handleApiError } from "@/lib/api";
import { collectMetricsCached } from "@/lib/system-metrics.server";

/** 系统资源指标快照（仅管理员）：宿主资源 + DB 探活，供系统架构页轮询 */
export async function GET() {
  const session = await requireAdmin();
  if (!session) return fail("未登录或无权限", 401);

  try {
    return ok(await collectMetricsCached());
  } catch (error) {
    return handleApiError(error);
  }
}
