import { listCustomers } from "@/lib/repository";
import { CustomerManager } from "./CustomerManager";

export const dynamic = "force-dynamic";

export default async function MasterCustomerPage() {
  const customers = await listCustomers();
  return <CustomerManager initialCustomers={customers} />;
}
