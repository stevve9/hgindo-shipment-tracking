import { PublicTrackingView } from "@/components/PublicTrackingView";
import { getCurrentAgent } from "@/lib/auth";
import {
  getDefaultPreviewTracking,
  lookupPublicTrackingByQuery,
} from "@/lib/public-tracking";

export const dynamic = "force-dynamic";

export default async function PublicTrackingPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const [{ q }, session] = await Promise.all([searchParams, getCurrentAgent()]);
  const isInternalAgent = Boolean(session);

  if (q && q.trim()) {
    const data = await lookupPublicTrackingByQuery(q.trim());
    return (
      <PublicTrackingView
        data={data}
        searchedValue={q.trim()}
        isInvalid={!data}
        isInternalAgent={isInternalAgent}
      />
    );
  }

  // Jika agen internal membuka menu "Linimasa Tracking -> Dokumen Pengiriman" tanpa parameter,
  // tampilkan pratinjau shipment pertama sesuai desain 02-linimasa-dokumen-pengiriman.html.
  const preview = isInternalAgent ? await getDefaultPreviewTracking() : null;

  return (
    <PublicTrackingView
      data={preview}
      isInternalAgent={isInternalAgent}
    />
  );
}
