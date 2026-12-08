import { listShipmentsWithRelations } from "@/lib/booking-repository";
import {
  listAllStatusLogs,
  listEmailLogsDetailed,
  listEmailTemplates,
} from "@/lib/status-email-repository";
import { buildPublicTrackingUrl } from "@/lib/tracking-token";
import { PreAlertClient } from "./PreAlertClient";

export const dynamic = "force-dynamic";

export default async function KirimPreAlertPage({
  searchParams,
}: {
  searchParams: Promise<{ shipment?: string; stage?: string }>;
}) {
  const [{ shipment, stage }, items, templates, statusLogs, detailedEmailLogs] =
    await Promise.all([
      searchParams,
      listShipmentsWithRelations(),
      listEmailTemplates(),
      listAllStatusLogs(),
      listEmailLogsDetailed(),
    ]);

  // Buat tautan tracking bertanda tangan HMAC di server untuk pratinjau tiap shipment
  const trackingUrls: Record<string, string> = {};
  for (const item of items) {
    trackingUrls[item.shipment.idShipment] = buildPublicTrackingUrl(
      item.shipment.idShipment
    );
  }

  return (
    <PreAlertClient
      items={items}
      templates={templates}
      statusLogs={statusLogs}
      initialEmailLogs={detailedEmailLogs.map((d) => d.log)}
      trackingUrls={trackingUrls}
      defaultShipmentId={shipment}
      defaultStage={stage}
    />
  );
}
