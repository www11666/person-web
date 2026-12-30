import bcrypt from "bcryptjs";
import type { CredentialsConfig } from "next-auth/providers/credentials";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { verifyCaptcha } from "@/lib/captcha.server";

jest.mock("@/lib/prisma", () => ({ prisma: { user: { findUnique: jest.fn() } } }));
jest.mock("@/lib/captcha.server", () => ({ verifyCaptcha: jest.fn() }));
jest.mock("@/lib/rate-limit", () => ({
  extractClientIp: () => "test-ip",
  rateLimit: () => ({ allowed: true }),
}));

const owner = { id: "owner-id", username: "test_owner", name: "Owner", role: "ADMIN", avatar: null };
const legacy = { ...owner, id: "legacy-id", username: "admin" };
const provider = authOptions.providers[0] as CredentialsConfig;
const authorize = provider.options!.authorize!;
const credentials = { password: "fixture-password", captchaCode: "TEST", captchaId: "fixture" };
const request = { headers: {}, body: {}, query: {}, method: "POST" };

beforeEach(() => {
  jest.replaceProperty(process, "env", { ...process.env, SITE_OWNER_USERNAME: owner.username });
  jest.mocked(verifyCaptcha).mockReturnValue(true);
});

afterEach(() => jest.restoreAllMocks());

it("accepts the site owner through the only credentials provider", async () => {
  expect(authOptions.providers.map(item => item.id)).toEqual(["credentials"]);
  jest.mocked(prisma.user.findUnique).mockResolvedValue({
    ...owner, password: bcrypt.hashSync(credentials.password, 4),
  } as never);
  await expect(authorize({ ...credentials, username: owner.username }, request)).resolves.toMatchObject({
    id: owner.id, username: owner.username, role: owner.role,
  });
});

it("rejects a legacy administrator even with the correct password", async () => {
  jest.mocked(prisma.user.findUnique).mockResolvedValue({
    ...legacy, password: bcrypt.hashSync(credentials.password, 4),
  } as never);
  await expect(authorize({ ...credentials, username: legacy.username }, request)).resolves.toBeNull();
});

it("rejects an invalid captcha before checking the account", async () => {
  jest.mocked(verifyCaptcha).mockReturnValue(false);
  await expect(authorize({ ...credentials, username: owner.username }, request)).rejects.toThrow("captcha_invalid");
});

it("clears a legacy administrator's existing session claims", async () => {
  jest.mocked(prisma.user.findUnique).mockResolvedValue(legacy as never);
  const token = { id: legacy.id, username: legacy.username, role: legacy.role };
  const jwt = authOptions.callbacks!.jwt!;
  await expect(jwt({ token } as Parameters<typeof jwt>[0])).resolves.toEqual({});
});
