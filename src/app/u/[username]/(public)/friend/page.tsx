import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getSiteUser } from "@/lib/site";
import { CollectionHeader } from "@/components/public/collection-header";
import { Spotlight } from "@/components/public/spotlight";
import { EmptyState } from "@/components/ui/empty-state";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "友链", description: "我的朋友们" };

export default async function FriendPage({ params: routeParams }: { params: Promise<{ username: string }> }) {
  const params = await routeParams;
  const user = await getSiteUser(params.username);
  if (!user) notFound();

  const friends = await prisma.friend.findMany({
    where: { userId: user.id },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
  });

  return (
    <div className="flex flex-col gap-10">
      <CollectionHeader section="friend" ownerId={user.id} description={`常去的网站 · ${friends.length} 位朋友`} />

      {friends.length === 0 ? (
        <EmptyState title="暂无友链" />
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {friends.map((friend, i) => (
            <Spotlight
              key={friend.id}
              className="ink-rise h-full"
              style={{ "--rise-i": i } as React.CSSProperties}
            >
              <a
                href={friend.url}
                target="_blank"
                rel="noopener noreferrer"
                className="spot-row group flex h-full items-center gap-4 rounded-xl border border-border bg-card/95 p-5 transition-all duration-300 ease-out hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-[0_14px_34px_-18px_rgba(27,26,23,0.3)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring dark:hover:shadow-[0_14px_34px_-18px_rgba(0,0,0,0.55)]"
              >
                <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-full border border-border">
                  {friend.avatar ? (
                    <Image
                      src={friend.avatar}
                      alt={friend.name}
                      fill
                      sizes="56px"
                      className="object-cover transition-transform duration-300 ease-out group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-muted text-base font-bold text-muted-foreground transition-colors duration-300 group-hover:text-primary">
                      {friend.name.charAt(0)}
                    </div>
                  )}
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="flex items-center gap-1 font-medium transition-colors group-hover:text-primary">
                    {friend.name}
                    <ArrowUpRight
                      aria-hidden="true"
                      className="h-3.5 w-3.5 -translate-x-0.5 translate-y-0.5 text-primary transition-all duration-300 ease-out group-hover:translate-x-0 group-hover:translate-y-0 group-hover:opacity-100"
                    />
                  </span>
                  <span className="truncate font-mono text-xs text-primary">{friend.url.replace(/^https?:\/\//i, "").split("/")[0]}</span>
                  {friend.description && (
                    <span className="line-clamp-2 text-sm text-muted-foreground">
                      {friend.description}
                    </span>
                  )}
                </div>
              </a>
            </Spotlight>
          ))}
        </div>
      )}
    </div>
  );
}
