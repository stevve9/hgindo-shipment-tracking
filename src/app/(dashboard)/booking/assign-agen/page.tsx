import { listShipmentsWithRelations } from "@/lib/booking-repository";
import { listOverseasAgents } from "@/lib/repository";
import { AssignAgentClient } from "./AssignAgentClient";

export const dynamic = "force-dynamic";

export default async function AssignOverseasAgentPage() {
  const [shipments, overseasAgents] = await Promise.all([
    listShipmentsWithRelations(),
    listOverseasAgents(),
  ]);

  return (
    <AssignAgentClient
      initialShipments={shipments}
      overseasAgents={overseasAgents}
    />
  );
}
