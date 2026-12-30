import { prisma } from "@/lib/prisma";
import { fail, ok, requireUser, handleApiError } from "@/lib/api";
import { mediaReferences } from "@/lib/media-references";

export async function GET(request: Request) {
  const session = await requireUser();
  if (!session) return fail("未登录", 401);
  const query = new URL(request.url).searchParams;
  const kind = query.get("kind");
  const where = { id: query.get("id") ?? "", userId: session.user.id };
  try {
    const record = kind === "photos" ? await prisma.photo.findFirst({ where }) : kind === "tracks" ? await prisma.track.findFirst({ where }) : null;
    if (!record) return fail("媒体记录不存在", 404);
    const references = await mediaReferences(session.user.id, record.src);
    return ok(references.filter(row => row.kind !== kind || row.id !== record.id));
  } catch (error) { return handleApiError(error); }
}
