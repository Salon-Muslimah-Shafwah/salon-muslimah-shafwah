import { requireActor } from "@/server/auth";
import { listStaff } from "@/server/services/staff";
import { getCatalog } from "@/server/services/catalog";
import { StaffManager } from "@/features/staff/staff-manager";
export default async function Page() {
  const user = await requireActor();
  const [staff, catalog] = await Promise.all([listStaff(user), getCatalog(user)]);
  return <StaffManager staff={staff} services={catalog.services} />;
}
