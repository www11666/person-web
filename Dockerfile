# ==========================================
# 动态个人博客 —— Docker 镜像
# 生产环境：Next.js + PostgreSQL + Prisma
# ==========================================

FROM node:24-alpine

# 启用 pnpm
RUN corepack enable && corepack prepare pnpm@11.25.0 --activate

WORKDIR /app

# 1. 先安装依赖（充分利用构建缓存）
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY prisma ./prisma
RUN pnpm install --frozen-lockfile

# 2. 复制源码并构建（PostgreSQL 环境）
COPY . .

ENV NEXT_TELEMETRY_DISABLED=1

# NEXT_PUBLIC_* 变量在构建时内联，通过构建参数注入（Giscus 评论配置等）
ARG NEXT_PUBLIC_SITE_URL="http://localhost:3000"
ARG NEXT_PUBLIC_GISCUS_REPO=""
ARG NEXT_PUBLIC_GISCUS_REPO_ID=""
ARG NEXT_PUBLIC_GISCUS_CATEGORY="Announcements"
ARG NEXT_PUBLIC_GISCUS_CATEGORY_ID=""
ENV NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL
ENV NEXT_PUBLIC_GISCUS_REPO=$NEXT_PUBLIC_GISCUS_REPO
ENV NEXT_PUBLIC_GISCUS_REPO_ID=$NEXT_PUBLIC_GISCUS_REPO_ID
ENV NEXT_PUBLIC_GISCUS_CATEGORY=$NEXT_PUBLIC_GISCUS_CATEGORY
ENV NEXT_PUBLIC_GISCUS_CATEGORY_ID=$NEXT_PUBLIC_GISCUS_CATEGORY_ID

# 使用 PostgreSQL Schema 生成 Prisma Client 并构建 Next.js
RUN mkdir -p public/uploads storage/uploads && pnpm db:generate:prod && pnpm exec next build

ENV NODE_ENV=production
ENV PORT=3000

EXPOSE 3000

# 启动前自动同步数据库结构并初始化数据，然后启动应用
CMD ["sh", "-c", "pnpm db:push:prod && pnpm db:seed && pnpm start"]
