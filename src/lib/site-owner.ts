export function siteOwnerUsername(): string {
  return process.env.SITE_OWNER_USERNAME?.trim() || "huangshiqi";
}

export function isSiteOwner(account: { username?: string; role?: string } | null | undefined): boolean {
  return account?.username === siteOwnerUsername() && account.role === "ADMIN";
}
