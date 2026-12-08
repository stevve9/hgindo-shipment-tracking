import { getCurrentAgent } from "@/lib/auth";
import { listHGIndoAgents } from "@/lib/repository";
import { HGIndoAgentManager } from "./HGIndoAgentManager";

export const dynamic = "force-dynamic";

export default async function MasterHGIndoAgentPage() {
  const [agents, session] = await Promise.all([
    listHGIndoAgents(),
    getCurrentAgent(),
  ]);

  return (
    <HGIndoAgentManager
      initialAgents={agents}
      currentAgentId={session?.agent.idAgentHGIndo ?? ""}
    />
  );
}
