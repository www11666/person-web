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

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {users.map((user) => (
          <Link
            key={user.id}
            href={`/u/${user.username}`}
            className="group flex flex-col items-center gap-3 rounded-xl border border-border bg-card p-6 text-center shadow-sm transition-shadow hover:shadow-md"
          >
            <div className="relative h-16 w-16 overflow-hidden rounded-full bg-muted">
              {user.avatar ? (
                <Image src={user.avatar} alt={user.name} fill className="object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-2xl font-bold text-muted-foreground/40">
                  {user.name.charAt(0)}
                </div>
              )}
            </div>
            <div>
              <div className="font-mono text-lg font-semibold group-hover:text-primary">{user.name}</div>
              <div className="mt-1 text-sm text-muted-foreground">
                @{user.username} · {user._count.posts} 篇文章
              </div>
              {user.bio && <p className="mt-2 text-sm text-muted-foreground line-clamp-2">{user.bio}</p>}
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
