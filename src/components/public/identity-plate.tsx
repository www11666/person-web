import Link from "next/link";
import { ArrowRight, Github, Mail, Twitter, Globe, AtSign } from "lucide-react";
import type { SiteUser, SitePlateStats } from "@/lib/site";
import { parseSocialLinks, cn } from "@/lib/utils";
import { LivingSeal } from "@/components/brand/living-seal";
import { PlateSearch } from "@/components/public/plate-search";

const SOCIAL_ICONS = {
  github: Github,
  email: Mail,
  twitter: Twitter,
  weibo: AtSign,
  website: Globe,
} as const;

export function statRows(stats: SitePlateStats) {
  const years = stats.createdAt
    ? Math.max(1, new Date().getFullYear() - new Date(stats.createdAt).getFullYear())
    : 0;
  const latestDate = stats.latestPublishedAt ? new Date(stats.latestPublishedAt) : null;
  return [
    { key: "postCount", value: stats.postCount.toLocaleString("zh-CN"), label: "文章" },
    { key: "totalViews", value: stats.totalViews.toLocaleString("zh-CN"), label: "总浏览" },
    {
      key: "latest",
      value: latestDate
        ? `${latestDate.getFullYear()}.${String(latestDate.getMonth() + 1).padStart(2, "0")}`
        : "——",
      label: "更新",
    },
    { key: "years", value: years ? `${years}` : "——", label: "建站·年" },
  ];
}

/**
 * 活印章名帖：整站唯一「需要明确浮起的一次性时刻」的卡片，允许 shadow-sm。
 * hero = 首页首屏主角（大印 + 姓名 + 落款 + 数据行 + 主搜索 + CTA）
 * compact = about 页资料卡（印章 + 姓名 + bio + 数据行 + 社交）
 */
export function IdentityPlate({
  user,
  stats,
  variant = "hero",
  basePath,
}: {
  user: SiteUser;
  stats: SitePlateStats;
  variant?: "hero" | "compact";
  basePath: string;
}) {
  const links = parseSocialLinks(user.socialLinks);
  const latestHref = stats.latestPublishedAt ? `${basePath}/archive` : basePath;
  const isHero = variant === "hero";

  return (
    <section
      className={cn(
        "relative overflow-hidden rounded-lg border border-border bg-card shadow-sm",
        isHero ? "p-7 sm:p-10" : "p-6 sm:p-8"
      )}
    >
      {/* 右下宿主印章水印（纯装饰，极小透明） */}
      <div className="pointer-events-none absolute -bottom-10 -right-10 opacity-[0.04]" aria-hidden="true">
        <LivingSeal name={user.name} size={170} />
      </div>

      <div className={cn("relative flex items-start justify-between gap-6", !isHero && "flex-col-reverse sm:flex-row")}>
        <div className="min-w-0 flex-1">
          <h1
            className={cn(
              "font-bold tracking-tight",
              isHero ? "text-4xl sm:text-5xl" : "text-3xl"
            )}
          >
            {user.name}
          </h1>
          {user.bio && (
            <p className="mt-3 max-w-xl leading-relaxed text-muted-foreground">{user.bio}</p>
          )}

          {/* 数据行：数据 → mono + tabular */}
          <dl className={cn("mt-6 grid grid-cols-4 gap-3", !isHero && "mt-4")}>
            {statRows(stats).map((row) => (
              <div key={row.key} className="flex flex-col gap-1">
                <dd className="font-mono text-lg tabular-nums text-foreground">{row.value}</dd>
                <dt className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                  {row.label}
                </dt>
              </div>
            ))}
          </dl>

          {isHero && <PlateSearch basePath={basePath} />}

          {isHero ? (
            <div className="mt-7 flex items-center gap-5">
              <Link
                href={latestHref}
                className="group inline-flex items-center gap-1.5 text-sm font-medium text-primary"
              >
                <span className="border-b-2 border-primary pb-0.5 transition-all duration-300 group-hover:pr-1">
                  阅读最新
                </span>
                <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5" />
              </Link>
              <Link
                href={`${basePath}/about`}
                className="text-sm text-muted-foreground transition-colors hover:text-foreground"
              >
                关于我
              </Link>
            </div>
          ) : (
            Object.entries(links).filter(([, v]) => v).length > 0 && (
              <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2">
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
                        className="inline-flex items-center gap-1.5 font-mono text-sm text-muted-foreground underline-offset-4 transition-colors hover:text-primary hover:underline"
                      >
                        <Icon className="h-4 w-4" /> {key}
                      </Link>
                    );
                  })}
              </div>
            )
          )}
        </div>

        <div className={cn("shrink-0", isHero ? "pt-1" : "pt-1 sm:pt-1")}>
          <LivingSeal name={user.name} size={isHero ? 96 : 76} />
        </div>
      </div>
    </section>
  );
}
