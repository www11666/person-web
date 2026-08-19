import { notFound } from "next/navigation";
import { getSiteUser } from "@/lib/site";
import { Header } from "@/components/public/header";
import { Footer } from "@/components/public/footer";

export default async function SiteLayout({
  children,
  params,
}: Readonly<{
  children: React.ReactNode;
  params: { username: string };
}>) {
  const user = await getSiteUser(params.username);
  if (!user) notFound();

  return (
    <div className="flex min-h-screen flex-col">
      <Header user={user} />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">{children}</main>
      <Footer user={user} />
    </div>
  );
}
