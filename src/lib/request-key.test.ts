import { createRequestKey } from "./request-key";

test("creates a UUID v4 with the crypto API available over plain HTTP", () => {
  const originalCrypto = Object.getOwnPropertyDescriptor(globalThis, "crypto")!;
  const getRandomValues = crypto.getRandomValues.bind(crypto);
  Object.defineProperty(globalThis, "crypto", { configurable: true, value: { getRandomValues } });
  try {
    const key = createRequestKey();
    expect(key).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(createRequestKey()).not.toBe(key);
  } finally {
    Object.defineProperty(globalThis, "crypto", originalCrypto);
  }
});
