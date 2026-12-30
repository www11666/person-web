import { boundedBody } from "./bounded-body";

test("accepts a body exactly at the byte limit", async () => {
  expect((await boundedBody(new Response("abc"), 3))?.toString()).toBe("abc");
});

test("counts bytes across chunks when no length was announced", async () => {
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new Uint8Array(3));
      controller.enqueue(new Uint8Array(2));
      controller.close();
    },
  });
  expect(await boundedBody(new Response(body), 4)).toBeNull();
});
