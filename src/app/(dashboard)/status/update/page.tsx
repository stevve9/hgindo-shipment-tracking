import { getCurrentAgent } from "@/lib/auth";
import { listShipmentsWithRelations } from "@/lib/booking-repository";
import { listAllStatusLogs } from "@/lib/status-email-repository";
import { UpdateStatusClient } from "./UpdateStatusClient";

export const dynamic = "force-dynamic";

export default async function UpdateStatusPage({
  searchParams,
}: {
  searchParams: Promise<{ shipment?: string }>;
}) {
  const [{ shipment }, items, logs, session] = await Promise.all([
    searchParams,
    listShipmentsWithRelations(),
    listAllStatusLogs(),
    getCurrentAgent(),
  ]);

  return (
    <UpdateStatusClient
      initialItems={items}
      initialLogs={logs}
      defaultShipmentId={shipment}
      currentAgentName={session?.agent.namaHGIndo ?? "Agen HGINDO"}
    />
  );
}
