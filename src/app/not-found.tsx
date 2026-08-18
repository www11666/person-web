import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-4 text-center">
      <p className="text-6xl font-bold text-primary">404</p>
      <h1 className="text-2xl font-bold">页面不存在</h1>
      <p className="max-w-md text-sm text-muted-foreground">
        你访问的页面不存在或已被移除。
      </p>
      <Link href="/">
        <Button>返回首页</Button>
      </Link>
    </div>
  );
}
