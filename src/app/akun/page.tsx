import { redirect } from "next/navigation";
import { actor } from "@/server/auth";
import { Account } from "@/components/account";
export const dynamic = "force-dynamic";
export default async function Page() {
  const user = await actor();
  if (!user) redirect("/masuk");
  if (user.role !== "CUSTOMER") redirect(user.role === "OWNER" ? "/admin" : "/admin/reservasi");
  return (
    <section className="section">
      <Account />
    </section>
  );
}
