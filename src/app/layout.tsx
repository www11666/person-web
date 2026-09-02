import type { Metadata, Viewport } from "next";
import "@fontsource/noto-serif-sc/600.css";
import "@fontsource/noto-serif-sc/700.css";
import { ThemeProvider } from "@/components/public/theme-provider";
import { prisma } from "@/lib/prisma";
import "./globals.css";

/* 展示字体：思源宋体（宋体骨架只落在展示位：姓名、标题、数据大字）。
   Latin 字形一并由其覆盖，正文保持中性 sans；等宽标签走系统 mono。
   本地自托管（@fontsource，unicode-range 切片，运行时按需加载）——
   next/font/google 构建期需访问 fonts.gstatic.com，本机/国内服务器不可达。 */

/* 方向契约（活印章 · 生成式身份）：以 HTML 注释形式落到 body 首个子节点，
   在构建产物中可 grep（seed: generative-parametric-identity）。 */
const DIRECTION_CONTRACT = `<!--
DIRECTION CONTRACT · 活印章 / 生成式身份 (seed: generative-parametric-identity)
THESIS: 站点像一枚随内容每次落笔都会微调的姓名印；同一枚印记随最新内容与时间重绘几度，成为全场调色与节律的唯一源头。拒绝固定logo+固定强调色+卡片网格的模板默认。
OWN-WORLD: 纸墨双态恒定（暖白纸+近墨 / 深墨+暖白，无纯黑纯白）；强调色由内容种子派生，锁定群青藏蓝母色系内小幅波动，全场一致；生成式印章以姓名首字为底；展示位用宋体（思源宋），正文中性sans+CJK稳健栈，数据用衬线大字+等宽小标签；版式用排检线与抽屉标签，忌处处盒子卡片。
STORY: 访客几秒内知道"这是谁、为什么值得读"；一枚特别的印、一句落款、一眼可读的文章目录；翻开是一页舒适的阅读。每次再访调色与节律微调几度，"活"成为可回访的记忆点。
FIRST VIEWPORT: 印章+姓名大字+一行落款+「阅读最新」强调下划线CTA；下方最近文章排检目录式列表（时间轴排检线，非6卡盒子）。印章hover重绘；区块入场由种子派生，reduced-motion全静态。
FORM: 参数化生成身份×书卷排检；签名交互=页脚「再生成印记」控件+自动微调。
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
-->`;

/* 浏览器界面随纸墨双态着色（移动端地址栏 / 桌面 PWA 标题栏） */
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f5f1" },
    { media: "(prefers-color-scheme: dark)", color: "#101014" },
  ],
};

export async function generateMetadata(): Promise<Metadata> {
  // 构建期（Docker 无数据库）跳过查询；运行时再读取，保证后台修改后即时生效。
  // 注意：根布局不能设置 force-dynamic，否则会破坏 /404、/500 错误页的静态生成。
  const isBuild = process.env.NEXT_PHASE === "phase-production-build";
  const setting = isBuild
    ? null
    : await prisma.siteSetting.findUnique({ where: { id: "singleton" } });
  const siteTitle = setting?.siteTitle ?? "我的博客";
  const siteDescription = setting?.siteDescription ?? "";

  return {
    title: {
      default: siteTitle,
      template: `%s | ${siteTitle}`,
    },
    description: siteDescription,
    /* 站标「墨芒」：SVG 优先（现代浏览器），PNG 兜底；约定式 /favicon.ico 由 public 提供 */
    icons: {
      icon: [
        { url: "/icon.svg", type: "image/svg+xml" },
        { url: "/icon.png", type: "image/png", sizes: "48x48" },
      ],
      shortcut: "/favicon.ico",
    },
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
    openGraph: {
      type: "website",
      siteName: siteTitle,
      title: siteTitle,
      description: siteDescription,
    },
    robots: {
      index: true,
      follow: true,
    },
  };
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <body className="min-h-screen">
        {/* pt-instant 全站定格钩子：URL 带 ?pt-instant=1 时跳过全部过渡直达终态，
            供无头截图验证（CSS 动画在虚拟时间下可能饿帧停半路）；首屏内联，先于内容解析执行 */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              'try{if(new URLSearchParams(location.search).has("pt-instant"))document.documentElement.classList.add("pt-instant")}catch(e){}',
          }}
        />
        <span
          aria-hidden="true"
          className="hidden"
          dangerouslySetInnerHTML={{ __html: DIRECTION_CONTRACT }}
        />
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
