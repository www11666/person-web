import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Github, Mail, Twitter, Globe, AtSign, UserRound } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { parseSocialLinks } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "关于",
  description: "关于作者与本站",
};

const SOCIAL_ICONS: Record<string, typeof Github> = {
  github: Github,
  email: Mail,
  twitter: Twitter,
  weibo: AtSign,
  website: Globe,
};

export default async function AboutPage() {
  const setting = await prisma.siteSetting.findUnique({ where: { id: "singleton" } });
  if (!setting) notFound();

  const links = parseSocialLinks(setting.socialLinks);

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2 py-4">
        <h1 className="text-3xl font-bold tracking-tight">关于</h1>
        <p className="text-muted-foreground">认识一下我</p>
      </header>

      <div className="flex flex-col items-center gap-6 rounded-xl border border-border bg-card p-8 text-center sm:flex-row sm:text-left">
        <div className="relative h-28 w-28 shrink-0 overflow-hidden rounded-full border-4 border-primary/20">
          {setting.avatar ? (
            <Image src={setting.avatar} alt={setting.authorName} fill className="object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-primary/10">
              <UserRound className="h-12 w-12 text-primary/50" />
            </div>
          )}
        </div>
        <div className="flex flex-col gap-3">
          <h2 className="text-2xl font-bold tracking-tight">{setting.authorName}</h2>
          <p className="max-w-xl text-muted-foreground">{setting.authorBio}</p>
          <div className="flex justify-center gap-2 sm:justify-start">
            {Object.entries(links)
              .filter(([, value]) => value)
              .map(([key, value]) => {
                const Icon = SOCIAL_ICONS[key] ?? Globe;
                const href = key === "email" ? `mailto:${value}` : value;
                return (
                  <Link
                    key={key}
                    href={href ?? "#"}
                    target={key === "email" ? undefined : "_blank"}
                    rel="noopener noreferrer"
                    aria-label={key}
                    className="flex h-10 w-10 items-center justify-center rounded-lg border border-border transition-colors hover:border-primary hover:text-primary"
                  >
                    <Icon className="h-4 w-4" />
                  </Link>
                );
              })}
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card p-8">
        <h3 className="mb-4 text-xl font-semibold tracking-tight">关于本站</h3>
        <p className="leading-relaxed text-muted-foreground">{setting.siteDescription}</p>
      </div>
    </div>
  );
}
