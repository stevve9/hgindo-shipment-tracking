import {
  listAllShippingDocuments,
  listShipmentsWithRelations,
} from "@/lib/booking-repository";
import { BookingListClient } from "./BookingListClient";

export const dynamic = "force-dynamic";

export default async function DaftarBookingPage() {
  const [items, documents] = await Promise.all([
    listShipmentsWithRelations(),
    listAllShippingDocuments(),
  ]);

  const docCounts: Record<string, number> = {};
  for (const doc of documents) {
    docCounts[doc.idShipment] = (docCounts[doc.idShipment] ?? 0) + 1;
  }

  return <BookingListClient items={items} docCounts={docCounts} />;
}
