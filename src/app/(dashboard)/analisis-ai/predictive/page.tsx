import { listShipmentsWithPredictions } from "@/lib/ai-repository";
import { PredictiveAnalysisClient } from "./PredictiveAnalysisClient";

export const dynamic = "force-dynamic";

export default async function AIPredictiveAnalysisPage() {
  const items = await listShipmentsWithPredictions();
  return <PredictiveAnalysisClient initialItems={items} />;
}
