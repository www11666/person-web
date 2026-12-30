import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Github, Mail, Twitter, Globe, AtSign } from "lucide-react";
import type { SiteUser, SitePlateStats } from "@/lib/site";
import { parseSocialLinks, cn } from "@/lib/utils";
import { PlateSearch } from "@/components/public/plate-search";
import { NoteShortcut } from "@/components/public/note-shortcut";
import { HeroTilt } from "@/components/public/hero-tilt";
import { ParticleOrbits } from "@/components/public/particle-orbits";
import { ParticleText } from "@/components/public/particle-text";
import { MaskedHeading } from "@/components/public/masked-heading";
import { ProfileCard } from "@/components/public/profile-card";

const SOCIAL_ICONS = {
  github: Github,
  email: Mail,
  twitter: Twitter,
  weibo: AtSign,
  website: Globe,
} as const;

function statRows(stats: SitePlateStats) {
  const latestDate = stats.latestPublishedAt ? new Date(stats.latestPublishedAt) : null;
  return [
    { key: "postCount", value: stats.postCount.toLocaleString("zh-CN"), label: "文章" },
    { key: "tagCount", value: stats.tagCount.toLocaleString("zh-CN"), label: "标签" },
    { key: "totalViews", value: stats.totalViews.toLocaleString("zh-CN"), label: "总浏览" },
    {
      key: "latest",
      value: latestDate
        ? `${latestDate.getFullYear()}.${String(latestDate.getMonth() + 1).padStart(2, "0")}`
        : "——",
      label: "最近更新",
    },
  ];
}

/**
 * 名片卡首屏（玻璃拟态）：种子派生光斑滑板上浮一枚毛玻璃名片。
 * 动效：光斑漂移+色相呼吸、玻璃流光、渐变环旋转、数据滚动计数、指针 3D 倾斜。
 * hero = 首页首屏主角；compact = about 页资料卡（ProfileCard 名片 + 简介落款）。
 */
export function IdentityPlate({
  user,
  stats,
  variant = "hero",
  basePath,
  showNoteShortcut = false,
  fillSrc,
}: {
  user: SiteUser;
  stats: SitePlateStats;
  variant?: "hero" | "compact";
  basePath: string;
  showNoteShortcut?: boolean;
  /** 名字蒙版填充的图片（通常取相册第一张）；缺省用种子色流光渐变 */
  fillSrc?: string | null;
}) {
  const links = parseSocialLinks(user.socialLinks);
  const latestHref = stats.latestPublishedAt ? `${basePath}/archive` : basePath;
  const isHero = variant === "hero";

  if (!isHero) {
    return (
      <section className="animate-fade-up flex flex-col items-center">
        <h1 className="sr-only">{user.name}</h1>

        {/* 全息名片卡（ProfileCard 同款）：渐变字姓名 + 专业 + 人像融合背景 */}
        <ProfileCard
          name={user.name}
          title={user.profession ?? undefined}
          avatarUrl={user.avatar}
          fallbackChar={user.name.charAt(0)}
        />
        {/* 关于页：简介并入身份档案面板，此处仅出名片 */}
      </section>
    );
  }

  const socialEntries = Object.entries(links).filter(([, value]) => value);

  return (
    <section className="animate-fade-up">
      {/* 光斑滑板：种子派生色光场，卡片浮于其上 */}
      <div className="relative overflow-hidden rounded-[2rem] p-3 sm:p-6 lg:p-8">
        <div aria-hidden="true" className="aurora-field pointer-events-none absolute inset-0">
          <div className="aurora aurora-1 aurora-hue-1 absolute -left-16 -top-20 h-96 w-96 rounded-full blur-3xl" />
          <div className="aurora aurora-2 aurora-hue-2 absolute -right-24 top-1/4 h-[26rem] w-[26rem] rounded-full blur-3xl" />
          <div className="aurora aurora-3 aurora-hue-3 absolute -bottom-28 left-1/4 h-96 w-96 rounded-full blur-3xl" />
          <div className="aurora aurora-4 aurora-hue-4 absolute -bottom-10 right-8 h-72 w-72 rounded-full blur-3xl" />
        </div>

        {/* 毛玻璃名片（指针 3D 倾斜）—— 玻璃底属纸墨体系：亮=暖纸、暗=深墨 */}
        <HeroTilt>
          <div className="identity-plate-surface relative overflow-hidden rounded-3xl border border-border/70 bg-card/70 p-6 shadow-[0_24px_60px_-30px_rgba(27,26,23,0.32)] backdrop-blur-2xl dark:border-white/[0.08] dark:bg-card/60 dark:shadow-[0_24px_60px_-30px_rgba(0,0,0,0.55)] sm:p-9">
            

            {/* 头像 + 姓名 + 落款 */}
            <div className="relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 sm:gap-5">
              <div className="contents sm:flex sm:min-w-0 sm:flex-wrap sm:items-center sm:gap-x-6 sm:gap-y-3">
              {/* 旋转渐变环头像；无头像时以宋体首字代之 */}
              <div className="relative h-20 w-20 shrink-0 sm:h-24 sm:w-24">
                <span aria-hidden="true" className="ring-spin absolute inset-0 rounded-full" />
                <div className="absolute inset-[3px] overflow-hidden rounded-full border-2 border-card bg-background dark:border-white/15">
                  {user.avatar ? (
                    <Image
                      src={user.avatar}
                      alt={user.name}
                      fill
                      sizes="96px"
                      className="object-cover"
                    />
                  ) : (
                    <span
                      aria-hidden="true"
                      className="flex h-full w-full items-center justify-center font-display text-3xl font-semibold text-foreground sm:text-4xl"
                    >
                      {user.name.charAt(0)}
                    </span>
                  )}
                </div>
              </div>

              <div className="col-span-2 row-start-2 flex min-w-0 max-w-full flex-col items-start">
                <h1 className="max-w-full break-words font-display text-[clamp(2rem,5vw,3.25rem)] font-semibold leading-[1.12] tracking-tight">
                  <MaskedHeading text={user.name} fillSrc={fillSrc} />
                </h1>
                {user.profession && (
                  <p className="mt-2 inline-flex max-w-full items-center gap-2 text-sm font-medium text-foreground">
                    <span aria-hidden="true" className="h-px w-5 shrink-0 bg-primary" />
                    <span className="break-words">{user.profession}</span>
                  </p>
                )}
                {user.personaTag && (
                  <p className="mt-4 max-w-full break-words text-sm leading-6 text-muted-foreground">
                    {user.personaTag}
                  </p>
                )}
              </div>
            </div>

              <ParticleOrbits />
            </div>

            {user.bio && (
              <p className="relative mt-6 max-w-2xl whitespace-pre-line text-base leading-8 text-muted-foreground sm:text-lg">
                {user.bio}
              </p>
            )}

            {/* 数据彩字 + 社交圆钮 */}
            <div className="relative mt-9 flex flex-wrap items-end justify-between gap-x-10 gap-y-7">
              <div className="w-max max-w-full shrink-0">
                <dl className="grid grid-cols-2 gap-x-10 gap-y-5 sm:grid-cols-[repeat(4,auto)] sm:gap-x-10 lg:gap-x-14">
                  {statRows(stats).map((row, i) => (
                    <div
                      key={row.key}
                      className={cn("flex flex-col gap-2 animate-fade-up", `stagger-${i + 1}`)}
                    >
                      <dd
                        className={cn(
                          "font-display text-3xl font-semibold leading-none sm:text-4xl",
                          `stat-c${i + 1}`
                        )}
                      >
                        <ParticleText text={row.value} />
                      </dd>
                      <dt className="font-mono text-[10px] tracking-[0.22em] text-muted-foreground/80">
                        {row.label}
                      </dt>
                    </div>
                  ))}
                </dl>
              </div>

              {socialEntries.length > 0 && (
                <div className="flex items-center gap-2.5 sm:ml-auto">
                  {socialEntries.map(([key, value]) => {
                    const Icon = SOCIAL_ICONS[key as keyof typeof SOCIAL_ICONS] ?? Globe;
                    const href = key === "email" ? `mailto:${value}` : value;
                    return (
                      <Link
                        key={key}
                        href={href ?? "#"}
                        target={key === "email" ? undefined : "_blank"}
                        rel="noopener noreferrer"
                        aria-label={key}
                        className="press flex h-10 w-10 items-center justify-center rounded-full border border-border/70 bg-card/70 text-foreground/65 shadow-sm backdrop-blur transition-all duration-300 hover:-translate-y-0.5 hover:text-foreground hover:shadow-md dark:border-white/10 dark:bg-white/[0.06] dark:text-foreground/70"
                      >
                        <Icon className="h-[18px] w-[18px]" />
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>

            {/* CTA + 搜索 */}
            <div className="relative mt-9 flex flex-wrap items-center gap-x-7 gap-y-4 border-t border-border/70 pt-6 dark:border-white/10">
              {showNoteShortcut && <NoteShortcut username={user.username} />}
              <Link
                href={`${basePath}/project`}
                className="group inline-flex items-center gap-2 pb-0.5 font-display text-lg font-semibold text-foreground underline-cta"
              >
                看我的作品
                <ArrowRight className="h-[18px] w-[18px] transition-transform duration-300 group-hover:translate-x-1" />
              </Link>
              <Link href={latestHref} className="article-press inline-block text-sm text-muted-foreground underline-accent">
                阅读我的文章
              </Link>
              <Link
                href={`${basePath}/about`}
                className="font-mono text-xs tracking-[0.08em] text-muted-foreground underline-accent"
              >
                关于我
              </Link>
              <div aria-hidden="true" className="hidden flex-1 sm:block" />
              <div className="w-full sm:w-64">
                <PlateSearch basePath={basePath} />
              </div>
            </div>
          </div>
        </HeroTilt>
      </div>
    </section>
  );
}
