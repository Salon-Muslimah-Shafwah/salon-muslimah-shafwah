import { LayoutDashboard, ShoppingBag, Users, type LucideIcon } from "lucide-react";

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
}

/**
 * Navigasi hanya berisi halaman yang sudah bisa dipakai. Tambahkan item ketika
 * tiket halamannya selesai (Reservasi, Member, Tutup Kasir, Dashboard, Komisi,
 * Layanan, Pengaturan), supaya tidak ada tautan mati sesuai aturan Playbook.
 */
export const navItems: NavItem[] = [
  { to: "/kasir", label: "Kasir", icon: ShoppingBag },
  { to: "/member", label: "Member", icon: Users },
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
];

/** Bottom nav HP memuat maksimal 4 item; sisanya masuk ke "Lainnya". */
export const BOTTOM_NAV_LIMIT = 4;
