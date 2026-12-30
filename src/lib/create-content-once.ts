import { createHash } from "node:crypto";

/** A stable primary key makes a retried create safe across processes and restarts. */
export async function createContentOnce<T>(request: Request, userId: string, operations: { find: (id: string) => Promise<T | null>; create: (id?: string) => Promise<T> }): Promise<T> {
  const key = request.headers.get("Idempotency-Key");
  if (!key || !/^[0-9a-f-]{36}$/i.test(key)) return operations.create();
  const id = "request_" + createHash("sha256").update(`${userId}:${new URL(request.url).pathname}:${key}`).digest("hex");
  const existing = await operations.find(id);
  if (existing) return existing;
  try { return await operations.create(id); }
  catch (error) {
    if ((error as { code?: string }).code === "P2002") {
      const winner = await operations.find(id);
      if (winner) return winner;
    }
    throw error;
  }
}
