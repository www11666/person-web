import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSiteUser } from "@/lib/site";
import { parseStringArray } from "@/lib/utils";
import { PageHeader } from "@/components/public/page-header";
import { ProjectLedger, type LedgerProject } from "@/components/public/project-ledger";
import { EmptyState } from "@/components/ui/empty-state";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "项目", description: "我的项目展示" };

export default async function ProjectPage({ params }: { params: { username: string } }) {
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
    coverImage: project.coverImage,
    link: project.link,
    repo: project.repo,
  }));

  return (
    <div className="flex flex-col gap-10">
      <PageHeader title="项目" description="一些我做过的、正在做的项目" />

      {ledger.length === 0 ? (
        <EmptyState title="暂无项目" description="管理员可在后台添加项目" />
      ) : (
        <ProjectLedger projects={ledger} />
      )}
    </div>
  );
}
