import { listShipmentsWithPredictions } from "@/lib/ai-repository";
import { HighRiskAlertsClient } from "./HighRiskAlertsClient";

export const dynamic = "force-dynamic";

export default async function MonitorHighRiskAlertsPage() {
  const items = await listShipmentsWithPredictions();
  return <HighRiskAlertsClient initialItems={items} />;
}
