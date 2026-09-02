import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { TagManager } from "@/components/admin/tag-manager";
import { CountUp } from "@/components/public/count-up";
import { HudPageHeader } from "@/components/admin/hud-page-header";
import { Card, CardContent } from "@/components/ui/card";

export const metadata = {
  title: "标签管理",
};

export default async function AdminTagsPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");

  const userScope =
    session.user.role === "ADMIN" ? {} : { userId: session.user.id };

  const tags = await prisma.tag.findMany({
    where: { ...userScope },
    orderBy: { createdAt: "asc" },
    include: { _count: { select: { posts: true } } },
  });

  const usedCount = tags.filter((t) => t._count.posts > 0).length;

  return (
    <div className="flex flex-col gap-6">
      <HudPageHeader code="11" title="标签管理" sub="内容标签的索引与清理" />

      <Card className="hud-panel relative">
        <div className="hud-scan-clip" aria-hidden="true">
          <span className="hud-scan" />
        </div>
        <div className="flex items-baseline gap-2.5 border-b border-border px-5 py-4">
          <span className="font-mono text-[10px] tracking-[0.25em] text-primary/70">01</span>
          <h2 className="font-display text-base font-semibold">全部标签</h2>
          <span className="text-xs text-muted-foreground">
            共 <CountUp value={String(tags.length)} className="font-mono tabular" /> 个
          </span>
          <span className="ml-auto hidden font-mono text-[10px] tracking-widest text-muted-foreground/50 sm:block">
            {usedCount} 个已被文章挂载
          </span>
        </div>
        <CardContent className="p-5">
          <TagManager tags={tags} />
        </CardContent>
      </Card>
    </div>
  );
}
