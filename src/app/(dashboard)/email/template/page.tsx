import { listEmailTemplates } from "@/lib/status-email-repository";
import { EmailTemplateClient } from "./EmailTemplateClient";

export const dynamic = "force-dynamic";

export default async function EmailTemplatePage() {
  const templates = await listEmailTemplates();
  return <EmailTemplateClient initialTemplates={templates} />;
}
