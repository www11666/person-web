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

/** 后台 API 鉴权：未登录或非 ADMIN 角色返回 null */
export async function requireAdmin(): Promise<Session | null> {
  const session = await getServerSession(authOptions);
  if (!session) return null;
  if (session.user.role !== "ADMIN") return null;
  return session;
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
