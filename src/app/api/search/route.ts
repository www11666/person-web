import type { NextRequest } from "next/server";
import { getSiteUser } from "@/lib/site";
import { searchSite } from "@/lib/site-search";
import { searchQuerySchema } from "@/lib/validators";
import { ok, fail } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = request.nextUrl;
    const parsed = searchQuerySchema.safeParse({ q: searchParams.get("q") ?? "" });
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "参数错误", 400);

    const owner = await getSiteUser(searchParams.get("user") ?? "");
    if (!owner) return fail("用户不存在", 404);
    return ok(await searchSite(owner, parsed.data.q));
  } catch (error) {
    console.error("搜索接口错误：", error);
    return fail("搜索失败", 500);
  }
}
