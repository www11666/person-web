import { fail } from "@/lib/api";

export async function POST() {
  return fail("本站为个人站点，已关闭注册", 403);
}
