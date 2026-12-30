import { createContentOnce } from "./create-content-once";

function request(key: string) {
  return new Request("http://localhost/api/admin/projects", { headers: { "Idempotency-Key": key } });
}

const key = "d59e35f1-9c05-4f73-aa42-240312f26755";

test("a lost response can be retried without creating a second record", async () => {
  const rows = new Map<string, { id: string }>();
  const create = jest.fn(async (id = "default") => { const row = { id }; rows.set(id, row); return row; });
  const operations = { find: async (id: string) => rows.get(id) ?? null, create };
  const first = await createContentOnce(request(key), "owner", operations);
  expect(await createContentOnce(request(key), "owner", operations)).toEqual(first);
  expect(create).toHaveBeenCalledTimes(1);
});

test("the operation key is scoped to the current owner", async () => {
  const operations = { find: async () => null, create: async (id?: string) => ({ id }) };
  const first = await createContentOnce(request(key), "owner-a", operations);
  const second = await createContentOnce(request(key), "owner-b", operations);
  expect(first.id).not.toEqual(second.id);
});

test("a concurrent primary-key conflict returns the winning record", async () => {
  let queries = 0;
  const operations = {
    find: async (id: string) => ++queries === 1 ? null : { id },
    create: async (): Promise<{ id: string }> => { throw { code: "P2002" }; },
  };
  const result = await createContentOnce(request(key), "owner", operations);
  expect(result.id).toMatch(/^request_/);
  expect(queries).toBe(2);
});
