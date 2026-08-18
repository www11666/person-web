import Link from "next/link";
import { Button } from "@/components/ui/button";

/** 前台 not-found 边界：文章 / 分类 / 标签等不存在时返回 404 */
export default function PublicNotFound() {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 px-4 text-center">
      <p className="text-6xl font-bold text-primary">404</p>
      <h1 className="text-2xl font-bold">内容不存在</h1>
      <p className="max-w-md text-sm text-muted-foreground">
        你访问的文章、分类或标签不存在或已被移除。
      </p>
      <Link href="/">
        <Button>返回首页</Button>
      </Link>
    </div>
  );
}
