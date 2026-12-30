import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSiteUser } from "@/lib/site";
import { parseStringArray } from "@/lib/utils";
import { isProjectCoverSource } from "@/lib/project-cover";
import { CollectionHeader } from "@/components/public/collection-header";
import { type LedgerProject } from "@/components/public/project-ledger";
import { EmptyState } from "@/components/ui/empty-state";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "项目", description: "我的项目展示" };

export default async function ProjectPage({ params: routeParams }: { params: Promise<{ username: string }> }) {
  const params = await routeParams;
  const user = await getSiteUser(params.username);
  if (!user) notFound();

  const projects = await prisma.project.findMany({
    where: { userId: user.id },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
  });

  /* 序列化为纯数据（日期等不可序列化字段不传给客户端） */
  const ledger: LedgerProject[] = projects.map((project) => ({
    id: project.id,
    title: project.title,
    description: project.description,
    tags: parseStringArray(project.tags),
    coverImage: isProjectCoverSource(project.coverImage) ? project.coverImage : null,
    link: project.link,
    repo: project.repo,
    detailHref: `/u/${user.username}/project/${project.id}`,
  }));

  return (
    <div className="flex flex-col gap-10">
      <CollectionHeader section="project" ownerId={user.id} description={`个人作品 · 共 ${ledger.length} 个项目`} />

      {ledger.length === 0 ? (
        <EmptyState title="暂无项目" />
      ) : (
        <ul className="grid items-start gap-5 sm:grid-cols-2">
          {ledger.map(project => <li key={project.id} className="min-w-0 overflow-hidden rounded-2xl border border-border bg-card/95">
            {project.coverImage && <div className="relative aspect-[2/1]"><Image src={project.coverImage} alt="" fill sizes="(min-width: 640px) 440px, 90vw" className="object-cover" /></div>}
            <div className="p-5 sm:p-6">
              <h2 className="break-words font-display text-2xl font-semibold"><Link href={project.detailHref!} className="hover:text-primary">{project.title}</Link></h2>
              <p className="mt-3 whitespace-pre-line break-words text-sm leading-7 text-muted-foreground">{project.description}</p>
              {project.tags.length > 0 && <p className="mt-4 break-words text-xs text-muted-foreground">{project.tags.join(" / ")}</p>}
              {(project.detailHref || project.link || project.repo) && <div className="mt-4 flex flex-wrap gap-x-5 border-t border-border text-sm font-medium text-primary">
                {project.detailHref && <Link className="py-3" href={project.detailHref}>查看项目详情 →</Link>}
                {project.link && <a className="py-3" href={project.link} target="_blank" rel="noopener noreferrer">访问项目 ↗</a>}
                {project.repo && <a className="py-3" href={project.repo} target="_blank" rel="noopener noreferrer">源代码 ↗</a>}
              </div>}
            </div>
          </li>)}
        </ul>
      )}
    </div>
  );
}
