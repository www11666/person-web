import { createContentOnce } from "@/lib/create-content-once";
import type { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { noteSchema } from "@/lib/validators";
import { parseStringArray, serializeStringArray } from "@/lib/utils";
import {
  ok,
  fail,
  requireUser,
  ownerWhere,
  handleApiError,
  readJsonBody,
} from "@/lib/api";

/** 后台说说列表（按创建时间倒序） */
export async function GET() {
  const session = await requireUser();
  if (!session) return fail("未登录", 401);
  try {
    const notes = await prisma.note.findMany({
      where: ownerWhere(session),
      orderBy: { createdAt: "desc" },
    });
    return ok(notes.map((n) => ({ ...n, images: parseStringArray(n.images) })));
  } catch (error) {
    return handleApiError(error);
  }
}

/** 新建说说 */
export async function POST(request: NextRequest) {
  const session = await requireUser();
  if (!session) return fail("未登录", 401);
  try {
    const bodyResult = await readJsonBody(request);
    if (!bodyResult.ok) return bodyResult.response;

    const parsed = noteSchema.safeParse(bodyResult.data);
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "参数错误", 400);

    const note = await createContentOnce(request, session.user.id, {
      // A prior create may already have been moved to the trash.
      find: id => prisma.note.findUnique({ where: { id, deletedAt: undefined } }),
      create: id => prisma.note.create({
        data: {
          ...(id ? { id } : {}),
          content: parsed.data.content,
          images: serializeStringArray(parsed.data.images),
          mood: parsed.data.mood || null,
          userId: session.user.id,
        },
      }),
    });
    return ok({ ...note, images: parseStringArray(note.images) }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
