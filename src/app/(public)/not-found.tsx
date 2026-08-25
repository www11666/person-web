import Link from "next/link";

/** 前台 not-found 边界：文章 / 分类 / 标签等不存在时返回 404 */
export default function PublicNotFound() {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 px-4 text-center">
      <p className="font-mono text-7xl font-bold tabular tracking-tight text-primary">404</p>
      <span aria-hidden="true" className="h-[2px] w-12 rounded-full bg-primary/60" />
      <h1 className="text-xl font-semibold tracking-tight">内容不存在</h1>
      <p className="text-sm text-muted-foreground">
        你访问的文章、分类或标签不存在或已被移除。
      </p>
      <Link
        href="/"
        className="mt-2 font-mono text-sm text-primary underline-offset-4 transition-colors hover:underline"
      >
        返回首页 →
      </Link>
    </div>
  );
}