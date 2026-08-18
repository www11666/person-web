"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("页面渲染出错：", error);
  }, [error]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-4 text-center">
      <h1 className="text-2xl font-bold">页面出错了</h1>
      <p className="max-w-md text-sm text-muted-foreground">
        抱歉，页面加载时发生了错误，请稍后重试。
      </p>
      <Button onClick={reset}>重新加载</Button>
    </div>
  );
}
