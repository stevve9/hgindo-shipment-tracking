import { EMAIL_TEMPLATE_STAGES } from "@/lib/constants";
import { listEmailTemplates } from "@/lib/status-email-repository";
import type { EmailTemplateStage } from "@/types/database";
import { EmailTemplateClient } from "./EmailTemplateClient";

export const dynamic = "force-dynamic";

interface EmailTemplatePageProps {
  searchParams: Promise<{ stage?: string }>;
}

export default async function EmailTemplatePage({
  searchParams,
}: EmailTemplatePageProps) {
  const [templates, params] = await Promise.all([
    listEmailTemplates(),
    searchParams,
  ]);

  const rawStage = params.stage ?? "";
  const initialStage = EMAIL_TEMPLATE_STAGES.includes(
    rawStage as EmailTemplateStage
  )
    ? (rawStage as EmailTemplateStage)
    : undefined;

  return (
    <EmailTemplateClient
      initialTemplates={templates}
      initialStage={initialStage}
    />
  );
}
