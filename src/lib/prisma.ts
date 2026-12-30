import { PrismaClient } from "@prisma/client";

const trashableModels = new Set(["Post", "Note", "Project"]);
const activeOperations = new Set([
  "findUnique", "findUniqueOrThrow", "findFirst", "findFirstOrThrow", "findMany",
  "count", "aggregate", "groupBy", "update", "updateMany",
]);

function createClient() {
  return new PrismaClient().$extends({
    query: {
      $allModels: {
        $allOperations({ model, operation, args, query }) {
          if (trashableModels.has(model) && activeOperations.has(operation)) {
            const filter = args as typeof args & { where?: { deletedAt?: unknown } };
            // 顶层查询默认只读取活跃内容。回收站和关联检查显式提供 deletedAt。
            if (!Object.hasOwn(filter.where ?? {}, "deletedAt")) {
              filter.where = { ...filter.where, deletedAt: null };
            }
          }
          return query(args);
        },
      },
    },
  });
}

const globalForPrisma = globalThis as unknown as {
  contentPrisma: ReturnType<typeof createClient> | undefined;
};

export const prisma = globalForPrisma.contentPrisma ?? createClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.contentPrisma = prisma;
}
