import { notFound } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { parseStringArray } from "@/lib/utils";
import { ProjectForm } from "@/components/admin/project-form";
import type { ProjectListItem } from "@/types";

export const metadata = { title: "编辑项目" };

export default async function EditProjectPage({ params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) notFound();

  // 归属校验：USER 只能编辑自己的项目，ADMIN 可编辑任意项目
  const project = await prisma.project.findFirst({
    where:
      session.user.role === "ADMIN"
        ? { id: params.id }
        : { id: params.id, userId: session.user.id },
  });
  if (!project) notFound();

  const formProject: ProjectListItem = { ...project, tags: parseStringArray(project.tags) };
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold tracking-tight">编辑项目</h1>
      <ProjectForm project={formProject} />
    </div>
  );
}
