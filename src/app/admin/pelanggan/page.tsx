import { requireActor } from "@/server/auth";
import { getCatalog } from "@/server/services/catalog";
import { CustomerManager } from "@/features/customers/customer-manager";
export default async function Page() {
  const user = await requireActor();
  const catalog = await getCatalog(user);
  return <CustomerManager owner={user.role === "OWNER"} tiers={catalog.tiers} />;
}
