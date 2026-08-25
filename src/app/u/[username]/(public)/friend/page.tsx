import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSiteUser } from "@/lib/site";
import { PageHeader } from "@/components/public/page-header";
import { EmptyState } from "@/components/ui/empty-state";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "友链", description: "我的朋友们" };

export default async function FriendPage({ params }: { params: { username: string } }) {
  const user = await getSiteUser(params.username);
  if (!user) notFound();

  const friends = await prisma.friend.findMany({
    where: { userId: user.id },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
  });

  return (
    <div className="flex flex-col gap-10">
      <PageHeader title="友链" description="我的朋友们" />

      {friends.length === 0 ? (
        <EmptyState title="暂无友链" description="敬请期待" />
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {friends.map((friend) => (
            <a
              key={friend.id}
              href={friend.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center gap-4 rounded-md border border-border p-4 transition-colors hover:border-primary/50"
            >
              <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-full border border-border">
                {friend.avatar ? (
                  <Image src={friend.avatar} alt={friend.name} fill sizes="56px" className="object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-muted text-base font-bold text-muted-foreground">
                    {friend.name.charAt(0)}
                  </div>
                )}
              </div>
              <div className="flex min-w-0 flex-col gap-1">
                <span className="font-medium transition-colors group-hover:text-primary">{friend.name}</span>
                {friend.description && (
                  <span className="line-clamp-2 text-sm text-muted-foreground">{friend.description}</span>
                )}
              </div>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
