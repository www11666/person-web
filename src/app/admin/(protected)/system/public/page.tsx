import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireAdmin } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { HudPageHeader } from "@/components/admin/hud-page-header";
import { SystemBoard } from "@/components/admin/system-board";

export const metadata = { title: "前台架构" };

/** MOD.18 前台架构 — 登录墙内前台站点读路径链路（与后台架构分页分画） */
export default async function PublicSystemPage() {
  const session = await requireAdmin();
  if (!session) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 py-20">
        <h1 className="text-2xl font-bold tracking-tight">无权访问</h1>
        <p className="text-center text-muted-foreground">
          系统链路属管理视图，仅管理员可查看。
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <HudPageHeader
        code="18"
        title="前台架构"
        sub="登录墙内前台站点 · 读路径"
        actions={
          <Link href="/admin/system">
            <Button variant="outline">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              后台架构
            </Button>
          </Link>
        }
      />
      <SystemBoard variant="public" />
    </div>
  );
}
