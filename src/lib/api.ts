/**
 * API 路由通用工具：统一响应格式 + 后台鉴权
 */
import { boundedBody } from "@/lib/bounded-body";
import { recordFailure } from "@/lib/maintenance";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import type { Session } from "next-auth";
import { authOptions } from "@/lib/auth";
import { isSiteOwner } from "@/lib/site-owner";
import type { ApiResponse } from "@/types";

/** 成功响应 */
export function ok<T>(data: T, init?: ResponseInit): NextResponse<ApiResponse<T>> {
  return NextResponse.json<ApiResponse<T>>(
    { success: true, data, error: null },
    init
  );
}

/** 失败响应 */
export function fail(message: string, status = 400): NextResponse<ApiResponse<null>> {
  if (status >= 500) void recordFailure(message);
  return NextResponse.json<ApiResponse<null>>(
    { success: false, data: null, error: message },
    { status }
  );
}

/** 获取已登录的站主会话 */
export async function requireUser(): Promise<Session | null> {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || !isSiteOwner(session.user)) return null;
  return session;
}

/** 后台管理仅对站主开放。 */
export const requireAdmin = requireUser;

/** 按当前站主的 ID 过滤。 */
export function ownerWhere(session: Session): { userId: string };
export function ownerWhere(session: Session, ownerField: "authorId"): { authorId: string };
export function ownerWhere(
  session: Session,
  ownerField: "authorId" | "userId" = "userId"
): { authorId: string } | { userId: string } {
  return ownerField === "authorId" ? { authorId: session.user.id } : { userId: session.user.id };
}

/** 统一错误处理：返回 500 */
export function handleApiError(error: unknown): NextResponse<ApiResponse<null>> {
  console.error("API 路由错误：", error);
  return fail("服务器内部错误", 500);
}

/** 判断是否为 Prisma 唯一约束冲突（P2002） */
export function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: string }).code === "P2002"
  );
}

/** 判断是否为 Prisma 外键约束错误（P2003） */
export function isForeignKeyConstraintError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: string }).code === "P2003"
  );
}

type JsonBodyResult =
  | { ok: true; data: unknown }
  | { ok: false; response: NextResponse<ApiResponse<null>> };

/** 解析 JSON 请求体：格式非法时返回 400（而非落到 500） */
export async function readJsonBody(request: Request): Promise<JsonBodyResult> {
  try {
    const bytes = await boundedBody(request, 1024 * 1024);
    if (!bytes) return { ok: false, response: fail("请求内容超过 1 MB，请缩短后再试", 413) };
    const data: unknown = JSON.parse(bytes.toString("utf8"));
    if (!data || typeof data !== "object" || Array.isArray(data)) return { ok: false, response: fail("请求内容必须是 JSON 对象", 400) };
    return { ok: true, data };
  } catch {
    return { ok: false, response: fail("请求体格式错误", 400) };
  }
}

export async function readUploadForm(request: Request, maxBytes: number) {
  const bytes = await boundedBody(request, maxBytes);
  if (!bytes) return { ok: false, response: fail("上传内容超过大小限制", 413) } as const;
  try {
    const data = await new Response(new Uint8Array(bytes), { headers: request.headers }).formData();
    return { ok: true, data } as const;
  } catch {
    return { ok: false, response: fail("请选择文件后重试", 400) } as const;
  }
}
