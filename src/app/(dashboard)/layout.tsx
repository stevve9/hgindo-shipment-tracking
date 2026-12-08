import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { getCurrentAgent } from "@/lib/auth";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getCurrentAgent();
  if (!session) {
    redirect("/login");
  }

  return (
    <AppShell agent={session.agent} mode={session.mode}>
      {children}
    </AppShell>
  );
}
