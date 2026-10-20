import { requireActor } from "@/server/auth";
import { getCatalog } from "@/server/services/catalog";
import { CatalogManager } from "@/features/catalog/catalog-manager";
export default async function Page() {
  const user = await requireActor();
  return (
    <CatalogManager catalog={await getCatalog(user)} owner={user.role === "OWNER"} inventory />
  );
}
