import { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProjectCaseStudy } from "@/components/public/project-case-study";
import { prisma } from "@/lib/prisma";

type Params = { username: string; id: string };

const getProject = cache(async (username: string, id: string) => {
  const project = await prisma.project.findFirst({ where: { id, owner: { username } } });
  if (!project) notFound();
  return project;
});

export async function generateMetadata({ params: routeParams }: { params: Promise<Params> }): Promise<Metadata> {
  const params = await routeParams;
  const project = await getProject(params.username, params.id);
  return { title: project.title, description: project.description };
}

export default async function ProjectPage({ params: routeParams }: { params: Promise<Params> }) {
  const params = await routeParams;
  const project = await getProject(params.username, params.id);
  return <ProjectCaseStudy project={project} username={params.username} backHref={`/u/${params.username}/project`} />;
}
