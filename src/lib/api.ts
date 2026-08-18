/**
 * API 路由通用工具：统一响应格式 + 后台鉴权
 */
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import type { Session } from "next-auth";
import { authOptions } from "@/lib/auth";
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
  return NextResponse.json<ApiResponse<null>>(
    { success: false, data: null, error: message },
    { status }
  );
}

/** 登录即可（USER 或 ADMIN），未登录返回 null */
export async function requireUser(): Promise<Session | null> {
  const session = await getServerSession(authOptions);
  if (!session) return null;
  return session;
}

/** 仅 ADMIN 返回 session，否则 null */
export async function requireAdmin(): Promise<Session | null> {
  const session = await requireUser();
  if (!session || session.user.role !== "ADMIN") return null;
  return session;
}

/**
 * 构建按归属过滤的 where：
 *  USER  → { [ownerField]: session.user.id }
 *  ADMIN → 传 userId 则 { [ownerField]: userId }，否则 {}（全部可见）
 */
export function ownerWhere(
  session: Session,
  ownerField: "authorId" | "userId" = "userId",
  userId?: string
): Record<string, unknown> {
  if (session.user.role === "ADMIN") {
    return userId ? { [ownerField]: userId } : {};
  }
  return { [ownerField]: session.user.id };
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
    return { ok: true, data: await request.json() };
  } catch {
    return { ok: false, response: fail("请求体格式错误", 400) };
  }
}
