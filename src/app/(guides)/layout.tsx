import { getServerSession } from "next-auth";
import { SessionProvider } from "next-auth/react";
import DashboardLayout from "@/components/DashboardLayout";
import CookieNotice from "@/components/public/CookieNotice";
import PublicFooter from "@/components/public/PublicFooter";
import PublicHeader from "@/components/public/PublicHeader";
import { authOptions } from "@/lib/auth";

export default async function GuidesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getServerSession(authOptions);

  if (session) {
    return (
      <SessionProvider session={session}>
        <DashboardLayout>{children}</DashboardLayout>
      </SessionProvider>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-white">
      <PublicHeader />
      <main className="flex-1 flex flex-col">{children}</main>
      <PublicFooter />
      <CookieNotice />
    </div>
  );
}
