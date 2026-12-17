import {
  listAllShippingDocuments,
  listShipmentsWithRelations,
} from "@/lib/booking-repository";
import { UploadDocumentsClient } from "./UploadDocumentsClient";

export const dynamic = "force-dynamic";

export default async function UploadShippingDocumentsPage() {
  const [shipments, documents] = await Promise.all([
    listShipmentsWithRelations(),
    listAllShippingDocuments(),
  ]);

  return (
    <UploadDocumentsClient
      initialShipments={shipments}
      initialDocuments={documents}
    />
  );
}
