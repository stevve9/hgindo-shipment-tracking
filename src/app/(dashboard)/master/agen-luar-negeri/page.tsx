import { listOverseasAgents } from "@/lib/repository";
import { OverseasAgentManager } from "./OverseasAgentManager";

export const dynamic = "force-dynamic";

export default async function MasterOverseasAgentPage() {
  const agents = await listOverseasAgents();
  return <OverseasAgentManager initialAgents={agents} />;
}
