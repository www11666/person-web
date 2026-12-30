import { loginDestination } from "./login-destination";

const origin = "http://localhost:3001";

describe("loginDestination", () => {
  it.each([
    ["/u/demo/blog/post?preview=1#details", "/u/demo/blog/post?preview=1#details"],
    [origin + "/u/demo/blog/post?preview=1#details", "/u/demo/blog/post?preview=1#details"],
    ["https://example.org/path", "/"],
    ["//example.org/path", "/"],
    [origin + "//example.org/path", "/"],
    ["javascript:alert(1)", "/"],
    [null, "/"],
  ])("resolves %s", (callback, expected) => {
    expect(loginDestination(callback, origin, "/")).toBe(expected);
  });

  it("uses the admin fallback when the destination is invalid", () => {
    expect(loginDestination("https://example.org", origin, "/admin/dashboard")).toBe("/admin/dashboard");
  });
});
