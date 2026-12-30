import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import type { Project } from "@prisma/client";
import { MarkdownRenderer } from "@/components/public/markdown-renderer";
import { projectDetails } from "@/lib/person-web-project";
import { isProjectCoverSource } from "@/lib/project-cover";
import { parseStringArray } from "@/lib/utils";

type CaseStudy = Pick<Project, "title" | "description" | "details" | "coverImage" | "tags" | "link" | "repo">;

export function ProjectCaseStudy({ project, username, backHref }: { project: CaseStudy; username: string; backHref?: string }) {
  const tags = parseStringArray(project.tags);
  const details = projectDetails(username, project);
  return (
    <article className="mx-auto flex w-full min-w-0 max-w-3xl flex-col gap-8">
      <header className="border-b border-border pb-6">
        {backHref && <Link href={backHref} className="mb-5 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-primary">
          <ArrowLeft size={15} aria-hidden /> 全部项目
        </Link>}
        <h1 className="break-words font-display text-4xl font-semibold tracking-tight sm:text-6xl">{project.title}</h1>
        <p className="mt-5 whitespace-pre-line break-words text-base leading-8 text-muted-foreground">{project.description}</p>
        {tags.length > 0 && <p className="mt-4 break-words font-mono text-xs leading-6 text-muted-foreground">{tags.join(" · ")}</p>}
        {(project.link || project.repo) && <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-primary">
          {project.link && <a href={project.link} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:underline">在线演示 <ArrowUpRight size={15} aria-hidden /></a>}
          {project.repo && <a href={project.repo} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:underline">查看源代码 <ArrowUpRight size={15} aria-hidden /></a>}
        </div>}
      </header>
      {isProjectCoverSource(project.coverImage) && <Image src={project.coverImage} alt={`${project.title} 封面`} width={1200} height={675}
        sizes="(min-width: 768px) 768px, 95vw" className="h-auto w-full rounded-xl border border-border" />}
      {details.trim() && <MarkdownRenderer className="min-w-0 break-words" content={details} />}
    </article>
  );
}
