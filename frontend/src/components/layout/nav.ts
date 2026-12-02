import {
  Banknote,
  CalendarDays,
  HandCoins,
  LayoutDashboard,
  ShoppingBag,
  Tags,
  Users,
  type LucideIcon,
} from "lucide-react";

export const NAV_GROUPS = ["Operasional", "Laporan", "Keuangan", "Kelola"] as const;

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  group: (typeof NAV_GROUPS)[number];
}

/**
 * Navigasi hanya berisi halaman yang sudah bisa dipakai. Tambahkan item ketika
 * tiket halamannya selesai (Tutup Kasir, Pengaturan),
 * supaya tidak ada tautan mati sesuai aturan Playbook.
 */
export const navItems: NavItem[] = [
  { to: "/kasir", label: "Kasir", icon: ShoppingBag, group: "Operasional" },
  { to: "/reservasi", label: "Reservasi", icon: CalendarDays, group: "Operasional" },
  { to: "/member", label: "Member", icon: Users, group: "Operasional" },
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard, group: "Laporan" },
  { to: "/komisi", label: "Komisi", icon: HandCoins, group: "Laporan" },
  { to: "/gaji", label: "Penggajian", icon: Banknote, group: "Keuangan" },
  { to: "/menu", label: "Menu & Harga", icon: Tags, group: "Kelola" },
];

/** Bottom nav HP memuat maksimal 4 item; sisanya masuk ke "Lainnya". */
export const BOTTOM_NAV_LIMIT = 4;
