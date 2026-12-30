import { PublicShareControl } from "@/components/admin/public-share-control";
import { notFound } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { parseStringArray } from "@/lib/utils";
import { ProjectForm } from "@/components/admin/project-form";
import type { ProjectListItem } from "@/types";

export const metadata = { title: "编辑项目" };

export default async function EditProjectPage({ params: routeParams }: { params: Promise<{ id: string }> }) {
  const params = await routeParams;
  const session = await getServerSession(authOptions);
  if (!session) notFound();

  const project = await prisma.project.findFirst({
    include: { publicShare: { select: { token: true } } },
    where: { id: params.id, userId: session.user.id },
  });
  if (!project) notFound();

  const formProject: ProjectListItem = { ...project, tags: parseStringArray(project.tags) };
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold tracking-tight">编辑项目</h1>
      <ProjectForm project={formProject} />
      {project.userId === session.user.id && <PublicShareControl kind="project" id={project.id} token={project.publicShare?.token ?? null} />}
    </div>
  );
}
