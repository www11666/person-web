import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getSiteUser, getSitePlateStats } from "@/lib/site";
import { PageHeader } from "@/components/public/page-header";
import { IdentityPlate } from "@/components/public/identity-plate";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "关于",
  description: "关于作者与本站",
};

export default async function AboutPage({ params }: { params: { username: string } }) {
  const user = await getSiteUser(params.username);
  if (!user) notFound();

  const stats = await getSitePlateStats(user.id);

  return (
    <div className="flex flex-col gap-10">
      <PageHeader title="关于" description="认识一下我" />

      <div className="pt-2">
        <IdentityPlate user={user} stats={stats} variant="compact" basePath={`/u/${user.username}`} />
      </div>
    </div>
  );
}
