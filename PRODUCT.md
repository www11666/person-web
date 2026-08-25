# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary user: the blogger/owner, for whom the site is a **self-expression platform first**（"自我表达优先"，非流量/转化驱动）。They maintain content through the admin backend and present their identity, writing, and projects to the world.

Visitors: readers and peers who land on the per-user public site (`/u/[username]`). Some are loyal readers returning to read long-form posts and essays; others are strangers arriving via search/shared links. Neither group is a performance/conversion target; the site exists to express the person.

## Product Purpose

A dynamic, self-hosted personal blog system (Next.js 14 + Prisma). Each registered user gets their own small personal site at `/u/[username]` serving: blog posts, essays, notes, projects, friends/category/tag/archive/about pages, full-text search, comments (Giscus), RSS, and a sitemap. The admin backend is where the owner manages all this content.

Success for this frontend redesign: the visitor frontend must be **instantly recognizable**（一眼有辨识度）, a **first-rate reading experience** for long Chinese text and code, and a **portfolio-grade presentation** of projects and identity — all three, unified under one coherent design language. "个人身份即是品牌."

## Positioning

A self-hosted blog that is visibly personal: not a platform template, but each user's own visual identity. The mechanism no neighbor can truthfully copy is the owner's personality — the redesign's job is to let that personality come through first, before conversion patterns.

## Operating Context

- Content and UI are **Chinese-first**（中文优先）: interface copy and body text are Chinese, so typography (weight, line-height, punctuation/标点, mixed CJK-Latin spacing) is a first-class concern.
- Interfaces are self-hosted via Docker + PostgreSQL in production (SQLite in dev).
- Content types managed by the owner: posts (文章), essays (杂谈), notes (说说), projects (项目), friends (友链), plus categories/tags/archive/about/search.
- Dark/light theme switching already exists (next-themes, `darkMode: "class"`); it must stay and be polished, not regressed.
- Whole-site **dynamic effects** are a confirmed preference（"全部加上动态效果"）: motion is a priority, not an afterthought.

## Capabilities and Constraints

- Stack: Next.js 14 (App Router) + TypeScript + Prisma 5 + Tailwind CSS 3 + NextAuth (Credentials) + react-markdown/rehype; source maps to CSS variables defined in `src/app/globals.css` and a shadcn-style `src/components/ui/*` layer.
- Public routes preserved (per-user, under `/u/[username]`): `/` home, `/blog/[slug]`, `/essay[/slug]`, `/note`, `/project`, `/friend`, `/category[/slug]`, `/tag[/slug]`, `/archive`, `/about`, `/search`; plus `/rss.xml` and sitemap. Directory page `/` lists all bloggers.
- Markdown is sanitized (rehype-sanitize) and includes TOC, code highlight, GFM.
- Multi-user scoping and auth/security were recently hardened; the redesign must not regress them.
- Image pipeline: `sharp` with `next/image`; cover images uploaded via admin.
- Accessibility: general web accessibility applies (colour contrast, focus states, reduced-motion); no product-specific mandated standard was established (reduced-motion must be honored given the motion-heavy direction).

## Brand Commitments

- **No formal logo exists**（"无logo，可发挥"）: the current mark is a first-letter monogram square. A new visual mark/wordmark may be designed freely.
- **Chinese-first** typography is a binding constraint.
- **Whole-site dynamic effects** are requested（"全部加上动态效果"）: rich, intentional motion across the site is an explicit want.
- Column labels and route structure are treated as preserved unless reopened explicitly.

## Evidence on Hand

- Existing visual implementation across `src/app/`, `src/components/public/`, `src/components/ui/`, and `src/app/globals.css` (incumbent design: shadcn-style blue-on-zinc, `font-mono` used as display type, centered hero, 3-column card grid).
- README.md documents features and structure; seeded content in `prisma/` provides realistic content for design proof.
- No invented testimonials, customers, metrics, or claims exist anywhere; none will be authored.

## Product Principles

1. The person leads: identity and recognizability outrank template familiarity; the first viewport must feel like the owner, not like a framework demo.
2. Reading is sacred: long-form Chinese text, code, and TOC must be comfortable, immersive, and beautiful.
3. One language, not a patchwork: a single coherent design system across every public page, applied without exception.
4. Motion is material: dynamic effects are approved and expected, orchestrated with intent and respecting reduced-motion.
5. Preserve what works: routes, content, multi-user scope, security, and dark/light switching are constraints, not casualties.

## Accessibility & Inclusion

General web accessibility applies (WCAG AA contrast, visible focus, keyboard navigable). Because the direction is motion-rich, `prefers-reduced-motion` must collapse all animation to static; entrance animation must not hide content from assistive tech.