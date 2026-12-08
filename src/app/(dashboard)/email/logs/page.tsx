import { listEmailLogsDetailed } from "@/lib/status-email-repository";
import { EmailLogsClient } from "./EmailLogsClient";

export const dynamic = "force-dynamic";

export default async function EmailLogsPage() {
  const logs = await listEmailLogsDetailed();
  return <EmailLogsClient initialLogs={logs} />;
}
