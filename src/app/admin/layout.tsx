import { NavLink as Link } from "@/components/nav-link";
import { redirect } from "next/navigation";
import {
  CalendarDays,
  Users,
  Receipt,
  Package,
  Scissors,
  Settings,
  ChartNoAxesCombined,
  UserRound,
} from "lucide-react";
import { actor } from "@/server/auth";
import { operations } from "@/lib/rules";
import { LogoutButton } from "@/components/logout-button";
export const dynamic = "force-dynamic";
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await actor();
  if (!user) redirect("/masuk");
  if (user.role === "CUSTOMER") redirect("/akun");
  const operational = operations.includes(user.role);
  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <p className="overline">Operasional Shafwah</p>
        <nav aria-label="Menu operasional">
          {user.role === "OWNER" && (
            <Link href="/admin">
              <ChartNoAxesCombined size={18} />
              Ringkasan
            </Link>
          )}
          <Link href="/admin/reservasi">
            <CalendarDays size={18} />
            Reservasi
          </Link>
          {operational && (
            <>
              <Link href="/admin/pelanggan">
                <Users size={18} />
                Pelanggan
              </Link>
              <Link href="/admin/kasir">
                <Receipt size={18} />
                Kasir dan transaksi
              </Link>
              <Link href="/admin/layanan">
                <Scissors size={18} />
                Layanan
              </Link>
              <Link href="/admin/inventori">
                <Package size={18} />
                Inventori
              </Link>
            </>
          )}
          {user.role === "OWNER" && (
            <>
              <Link href="/admin/staf">
                <UserRound size={18} />
                Staf
              </Link>
              <Link href="/admin/pengaturan">
                <Settings size={18} />
                Pengaturan
              </Link>
            </>
          )}
        </nav>
        <LogoutButton />
      </aside>
      <div className="admin-main">
        <p className="admin-role">
          Akses:{" "}
          {user.role === "OWNER"
            ? "Pemilik"
            : user.role === "THERAPIST" || user.role === "STAFF"
              ? "Terapis"
              : "Operasional"}{" "}
          · Waktu Indonesia Barat
        </p>
        {children}
      </div>
    </div>
  );
}
