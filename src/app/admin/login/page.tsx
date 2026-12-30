import { redirect } from "next/navigation";

export default async function LegacyAdminLogin({ searchParams: queryParams }: {
  searchParams: Promise<{ callbackUrl?: string | string[] }>;
}) {
  const searchParams = await queryParams;
  const callback = typeof searchParams.callbackUrl === "string" ? searchParams.callbackUrl : "/admin/dashboard";
  redirect(`/login?${new URLSearchParams({ callbackUrl: callback })}`);
}
