import type { Metadata } from "next";
import { ThemeProvider } from "@/components/public/theme-provider";
import { prisma } from "@/lib/prisma";
import "./globals.css";

/* 方向契约（活印章 · 生成式身份）：以 HTML 注释形式落到 body 首个子节点，
   在构建产物中可 grep（seed: generative-parametric-identity）。 */
const DIRECTION_CONTRACT = `<!--
DIRECTION CONTRACT · 活印章 / 生成式身份 (seed: generative-parametric-identity)
THESIS: 站点像一枚随内容每次落笔都会微调的姓名印；同一枚印记随最新内容与时间重绘几度，成为全场调色与节律的唯一源头。拒绝固定logo+固定强调色+卡片网格的模板默认。
OWN-WORLD: 纸墨双态恒定（暖白纸+近墨 / 深墨+暖白，无纯黑纯白）；强调色由内容种子派生，锁定群青藏蓝母色系内小幅波动，全场一致；生成式印章以姓名首字为底；中性几何sans+CJK稳健栈，日期用等宽数字；版式用排检线与抽屉标签，忌处处盒子卡片。
STORY: 访客几秒内知道"这是谁、为什么值得读"；一枚特别的印、一句落款、一眼可读的文章目录；翻开是一页舒适的阅读。每次再访调色与节律微调几度，"活"成为可回访的记忆点。
FIRST VIEWPORT: 印章+姓名大字+一行落款+「阅读最新」强调下划线CTA；下方最近文章排检目录式列表（时间轴排检线，非6卡盒子）。印章hover重绘；区块入场由种子派生，reduced-motion全静态。
FORM: 参数化生成身份×书卷排检；签名交互=页脚「再生成印记」控件+自动微调。
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
-->`;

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
