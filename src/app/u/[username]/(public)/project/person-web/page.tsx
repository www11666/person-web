import { ProjectCaseStudy } from "@/components/public/project-case-study";
import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { PERSON_WEB_OWNER, PERSON_WEB_TITLE } from "@/lib/person-web-project";
import { prisma } from "@/lib/prisma";
import { getSiteUser } from "@/lib/site";

export const metadata: Metadata = {
  title: "person-web · 项目详情",
  description: "个人作品与博客站点的设计和开发记录。",
};

const screenshots = [
  {
    file: "archive",
    title: "归档 · 让旧内容容易找到",
    alt: "归档页面，顶部是标题搜索和年份筛选，下方的文章按年份排列",
    caption: "用标题搜索和年份筛选组合查找。列表突出标题，把日期放到右侧，整行打开文章。",
  },
  {
    file: "dashboard",
    title: "后台 · 把发布变成日常",
    alt: "深蓝灰色后台工作台，首屏显示发布快捷入口、草稿、待办和最近更新",
    caption: "把继续写草稿、最近更新和待审评论放到首屏。编辑器支持 Markdown 预览、本机备份和快捷保存。",
  },
];

function CaseScreenshot({ file, alt, full = false }: { file: string; alt: string; full?: boolean }) {
  const src = `/projects/person-web/${file}.jpg`;
  return (
    <a href={src} target="_blank" rel="noreferrer" aria-label={`查看大图：${alt}`}
      className="block overflow-hidden rounded-xl border border-border bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">
      <Image src={src} alt={alt} width={1270} height={714} priority={full}
        sizes={full ? "(min-width: 1200px) 1000px, 90vw" : "(min-width: 768px) 44vw, 90vw"}
        className="h-auto w-full" />
    </a>
  );
}

export default async function PersonWebPage({ params: routeParams }: { params: Promise<{ username: string }> }) {
  const params = await routeParams;
  if (params.username !== PERSON_WEB_OWNER) notFound();
  const user = await getSiteUser(params.username);
  if (!user) notFound();
  const project = await prisma.project.findFirst({
    where: { userId: user.id, title: PERSON_WEB_TITLE },

    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
  });
  if (!project) notFound();
  if (project.details.trim()) return <ProjectCaseStudy project={project} username={user.username} backHref={`/u/${user.username}/project`} />;

  return (
    <article className="mx-auto flex w-full max-w-5xl flex-col gap-10 sm:gap-14">
      <header className="border-b border-border pb-7 sm:pb-9">
        <Link href={`/u/${user.username}/project`} className="inline-flex min-h-10 items-center gap-2 text-sm text-muted-foreground hover:text-primary">
          <ArrowLeft size={15} aria-hidden /> 全部项目
        </Link>
        <h1 className="mt-4 break-words font-display text-[clamp(3rem,9vw,6rem)] font-medium leading-none tracking-tight">person-web</h1>
        <p className="mt-4 max-w-2xl text-base leading-8 text-muted-foreground sm:text-lg">
          我用这个站整理作品、写技术随笔，也记录生活。从访客看到的首页，到自己每天用的发布后台，我都按实际使用场景设计和开发。
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
          <p className="font-mono text-xs leading-6 text-muted-foreground">Next.js 14 App Router · Prisma · SQLite · Tailwind CSS</p>
          {project.repo && <a href={project.repo} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-primary hover:underline">
            查看源代码 <ArrowUpRight size={15} aria-hidden />
          </a>}
        </div>
      </header>

      <figure>
        <CaseScreenshot file="home" alt="person-web 首页的个人名片、粒子轨道和作品入口" full />
        <figcaption className="mt-3 text-sm leading-7 text-muted-foreground">
          <strong className="font-medium text-foreground">首页 · 先认识我，再看作品</strong>
          <span className="block">把方向、简介、作品入口放在一屏内。粒子轨道集中在留白处，壁纸和内容之间加了独立的阅读底层。</span>
        </figcaption>
      </figure>

      <section aria-labelledby="person-web-work" className="grid gap-3 border-y border-border py-6 md:grid-cols-[minmax(0,1fr)_2fr] md:gap-8 sm:py-8">
        <h2 id="person-web-work" className="font-display text-2xl font-medium sm:text-3xl">我做了什么</h2>
        <div className="space-y-3 text-sm leading-7 text-muted-foreground sm:text-base">
          <p>我把个人名片、项目、文章和影像组织在同一个站点里。读者可以先从首页浏览代表作，再去归档按年份或关键词找文章。</p>
          <p>后台管理文章、杂谈、照片、项目和壁纸。我把创作入口和待处理事项集中到工作台，减少在多个管理页之间来回切换。</p>
        </div>
      </section>

      <section aria-labelledby="person-web-highlights" className="space-y-5">
        <h2 id="person-web-highlights" className="font-display text-2xl font-medium sm:text-3xl">设计亮点</h2>
        <div className="grid items-start gap-7 md:grid-cols-2 md:gap-5">
          {screenshots.map(({ file, title, alt, caption }) => (
            <figure key={file}>
              <CaseScreenshot file={file} alt={alt} />
              <figcaption className="mt-3 text-sm leading-7 text-muted-foreground">
                <strong className="block font-medium text-foreground">{title}</strong>
                {caption}
              </figcaption>
            </figure>
          ))}
        </div>
      </section>
    </article>
  );
}
