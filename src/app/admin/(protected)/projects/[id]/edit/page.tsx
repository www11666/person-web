import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { parseStringArray } from "@/lib/utils";
import { ProjectForm } from "@/components/admin/project-form";
import type { ProjectListItem } from "@/types";

export const metadata = { title: "编辑项目" };

export default async function EditProjectPage({ params }: { params: { id: string } }) {
  const project = await prisma.project.findUnique({ where: { id: params.id } });
  if (!project) notFound();

  const formProject: ProjectListItem = { ...project, tags: parseStringArray(project.tags) };
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold tracking-tight">编辑项目</h1>
      <ProjectForm project={formProject} />
    </div>
  );
}
