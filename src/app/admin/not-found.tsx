import Link from "next/link";
import { Button } from "@/components/ui/button";

/** 后台 not-found 边界：编辑不存在的资源时返回 404 */
export default function AdminNotFound() {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 px-4 text-center">
      <p className="text-6xl font-bold text-primary">404</p>
      <h1 className="text-2xl font-bold">内容不存在</h1>
      <p className="max-w-md text-sm text-muted-foreground">该资源不存在或已被删除。</p>
      <Link href="/admin/dashboard">
        <Button>返回仪表盘</Button>
      </Link>
    </div>
  );
}
