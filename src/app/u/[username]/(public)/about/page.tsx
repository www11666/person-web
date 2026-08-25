import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Github, Mail, Twitter, Globe, AtSign, UserRound } from "lucide-react";
import { getSiteUser } from "@/lib/site";
import { parseSocialLinks } from "@/lib/utils";
import { PageHeader } from "@/components/public/page-header";
import { LivingSeal } from "@/components/brand/living-seal";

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

export default async function AboutPage({ params }: { params: { username: string } }) {
  const user = await getSiteUser(params.username);
  if (!user) notFound();

  const links = parseSocialLinks(user.socialLinks);

  return (
    <div className="flex flex-col gap-10">
      <PageHeader title="关于" description="认识一下我" />

      <div className="flex flex-col gap-8 border-y border-border py-8 sm:flex-row sm:items-center sm:gap-10">
        <div className="relative h-28 w-28 shrink-0 overflow-hidden rounded-full border border-border">
          {user.avatar ? (
            <Image src={user.avatar} alt={user.name} fill className="object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-muted">
              <UserRound className="h-12 w-12 text-muted-foreground/50" />
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-4">
            <h2 className="text-2xl font-bold tracking-tight">{user.name}</h2>
            <LivingSeal name={user.name} size={34} />
          </div>
          {user.bio && <p className="mt-3 max-w-xl leading-relaxed text-muted-foreground">{user.bio}</p>}
          {Object.entries(links).some(([, v]) => v) && (
            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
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
                      className="inline-flex items-center gap-1.5 font-mono text-sm text-muted-foreground underline-offset-4 transition-colors hover:text-primary hover:underline"
                    >
                      <Icon className="h-4 w-4" />
                      {key}
                    </Link>
                  );
                })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
