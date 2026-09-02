import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { requireAdmin } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { HudPageHeader } from "@/components/admin/hud-page-header";
import { SystemBoard } from "@/components/admin/system-board";

export const metadata = { title: "后台架构" };

/** MOD.17 后台架构 — 管理系统真实指标 + 写路径链路（与前台架构分页分画） */
export default async function AdminSystemPage() {
  const session = await requireAdmin();
  if (!session) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 py-20">
        <h1 className="text-2xl font-bold tracking-tight">无权访问</h1>
        <p className="text-center text-muted-foreground">
          系统指标含宿主信息，仅管理员可查看。
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <HudPageHeader
        code="17"
        title="后台架构"
        sub="管理系统运行时 · 真实指标与写路径"
        actions={
          <Link href="/admin/system/public">
            <Button variant="outline">
              前台架构
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </Link>
        }
      />
      <SystemBoard variant="admin" />
    </div>
  );
}
