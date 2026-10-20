import { redirect } from "next/navigation";
import { actor } from "@/server/auth";
import { Account } from "@/components/account";
export const dynamic = "force-dynamic";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ reservasi?: string }>;
}) {
  const user = await actor();
  if (!user) redirect("/masuk");
  if (user.role !== "CUSTOMER") redirect(user.role === "OWNER" ? "/admin" : "/admin/reservasi");
  return (
    <section className="section">
      {(await searchParams).reservasi === "berhasil" && (
        <p className="form-success" role="status">
          Reservasi Anda berhasil dicatat. Detail kunjungan tersedia di bawah ini.
        </p>
      )}
      <Account />
    </section>
  );
}
