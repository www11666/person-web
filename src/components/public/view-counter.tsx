"use client";

import { useEffect, useRef, useState } from "react";

/** 客户端浏览量统计：挂载时请求一次文章详情接口（接口内自增），并展示自增后的最新值 */
export function ViewCounter({
  slug,
  username,
  initialViews,
}: {
  slug: string;
  username: string;
  initialViews: number;
}) {
  const counted = useRef(false);
  const [views, setViews] = useState(initialViews);

  useEffect(() => {
    if (counted.current) return;
    counted.current = true;
    fetch(`/api/posts/${slug}?user=${encodeURIComponent(username)}`, { method: "GET" })
      .then((response) => response.json())
      .then((result: { success?: boolean; data?: { views?: number } }) => {
        if (result?.success && typeof result.data?.views === "number") {
          setViews(result.data.views);
        } else {
          setViews((value) => value + 1);
        }
      })
      .catch(() => {
        // 统计失败不影响页面展示
      });
  }, [slug, username]);

  return <>{views} 次阅读</>;
}
