export function loginDestination(callbackUrl: string | null, origin: string, fallback: string): string {
  if (!callbackUrl) return fallback;

  try {
    const target = new URL(callbackUrl, origin);
    if (target.origin === origin && !target.username && !target.password && !target.pathname.startsWith("//")) {
      return target.pathname + target.search + target.hash;
    }
  } catch {
    // Invalid callback URLs fall back to the default page.
  }
  return fallback;
}
