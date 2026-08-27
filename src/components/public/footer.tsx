import Link from "next/link";
import { Github, Mail, Twitter, Globe, AtSign } from "lucide-react";
import { parseSocialLinks } from "@/lib/utils";
import type { SiteUser } from "@/lib/site";
import { ReseedButton } from "@/components/brand/reseed-button";
import { StatusBar } from "@/components/public/status-bar";

const SOCIAL_ICONS = {
  github: Github,
  email: Mail,
  twitter: Twitter,
  weibo: AtSign,
  website: Globe,
} as const;

export function Footer({
  user,
  latestPublishedAt = null,
}: {
  user: SiteUser;
  latestPublishedAt?: string | null;
}) {
  const links = parseSocialLinks(user.socialLinks);
  const year = new Date().getFullYear();

  return (
    <footer className="mt-16 border-t border-border bg-muted/30">
      <div className="border-b border-border">
        <StatusBar latestPublishedAt={latestPublishedAt} />
      </div>
      <div className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-10 sm:px-6 md:flex-row md:items-start md:justify-between">
        <div className="max-w-sm">
          <p className="text-sm text-muted-foreground">
            © {year} <span className="font-medium text-foreground">{user.name}</span>
          </p>
          {user.bio && (
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground/80">{user.bio}</p>
          )}
        </div>
        <div className="flex flex-col items-start gap-4">
          {Object.keys(links).length > 0 && (
            <div className="flex items-center gap-1">
              {Object.entries(links)
                .filter(([, value]) => value)
                .map(([key, value]) => {
                  const Icon = SOCIAL_ICONS[key as keyof typeof SOCIAL_ICONS] ?? Globe;
                  const href = key === "email" ? `mailto:${value}` : value;
                  return (
                    <Link
                      key={key}
                      href={href ?? "#"}
                      target={key === "email" ? undefined : "_blank"}
                      rel="noopener noreferrer"
                      aria-label={key}
                      className="press flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
                    >
                      <Icon className="h-4 w-4" />
                    </Link>
                  );
                })}
            </div>
          )}
          <ReseedButton />
        </div>
      </div>
    </footer>
  );
}
