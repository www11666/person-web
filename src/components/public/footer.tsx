import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { parseSocialLinks } from "@/lib/utils";
import { Github, Mail, Twitter, Globe, AtSign } from "lucide-react";

const SOCIAL_ICONS: Record<string, typeof Github> = {
  github: Github,
  email: Mail,
  twitter: Twitter,
  weibo: AtSign,
  website: Globe,
};

export async function Footer() {
  const setting = await prisma.siteSetting.findUnique({ where: { id: "singleton" } });
  const links = parseSocialLinks(setting?.socialLinks);
  const year = new Date().getFullYear();

  return (
    <footer className="mt-16 border-t border-border bg-muted/40">
      <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-4 px-4 py-8 sm:flex-row sm:px-6">
        <p className="text-sm text-muted-foreground">
          © {year} {setting?.authorName ?? "博主"} · {setting?.siteDescription ?? ""}
        </p>
        <div className="flex items-center gap-2">
          {Object.entries(links)
            .filter(([, value]) => value)
            .map(([key, value]) => {
              const Icon = SOCIAL_ICONS[key] ?? Globe;
              const href =
                key === "email" ? `mailto:${value}` : value;
              return (
                <Link
                  key={key}
                  href={href ?? "#"}
                  target={key === "email" ? undefined : "_blank"}
                  rel="noopener noreferrer"
                  aria-label={key}
                  className="flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
                >
                  <Icon className="h-4 w-4" />
                </Link>
              );
            })}
        </div>
      </div>
    </footer>
  );
}
