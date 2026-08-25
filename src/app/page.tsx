import Link from "next/link";
import Image from "next/image";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "博主们",
  description: "所有博主目录",
};

export default async function DirectoryPage() {
  const users = await prisma.user.findMany({
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      username: true,
      name: true,
      avatar: true,
      bio: true,
      _count: { select: { posts: { where: { status: "PUBLISHED" } } } },
    },
  });

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-8 px-4 py-10 sm:px-6">
      <section className="py-6 text-center">
        <h1 className="font-mono text-3xl font-bold tracking-tight sm:text-4xl">博主们</h1>
        <p className="mt-2 text-muted-foreground">选择一位博主进入他的站点</p>
      </section>

      <div className="flex flex-col divide-y divide-border border-y border-border">
        {users.map((user) => (
          <Link
            key={user.id}
            href={`/u/${user.username}`}
            className="group flex items-center gap-4 py-5 transition-colors sm:gap-5"
          >
            <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-full border border-border">
              {user.avatar ? (
                <Image src={user.avatar} alt={user.name} fill sizes="56px" className="object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-muted text-lg font-bold text-muted-foreground/50">
                  {user.name.charAt(0)}
                </div>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline gap-3">
                <span className="text-lg font-semibold tracking-tight transition-colors group-hover:text-primary">
                  {user.name}
                </span>
                <span className="tabular font-mono text-xs text-muted-foreground">
                  @{user.username} · {user._count.posts} 篇文章
                </span>
              </div>
              {user.bio && (
                <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{user.bio}</p>
              )}
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
