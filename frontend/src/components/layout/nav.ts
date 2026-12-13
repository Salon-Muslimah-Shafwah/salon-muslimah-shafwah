import {
  Banknote,
  CalendarDays,
  HandCoins,
  LayoutDashboard,
  MessageCircle,
  Scissors,
  ShoppingBag,
  Tags,
  Users,
  Wallet,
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
 * tiket halamannya selesai (Pengaturan),
 * supaya tidak ada tautan mati sesuai aturan Playbook.
 */
export const navItems: NavItem[] = [
  { to: "/kasir", label: "Kasir", icon: ShoppingBag, group: "Operasional" },
  { to: "/reservasi", label: "Reservasi", icon: CalendarDays, group: "Operasional" },
  { to: "/member", label: "Pelanggan", icon: Users, group: "Operasional" },
  { to: "/tutup-kasir", label: "Tutup Kasir", icon: Wallet, group: "Operasional" },
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard, group: "Laporan" },
  { to: "/komisi", label: "Komisi", icon: HandCoins, group: "Laporan" },
  { to: "/gaji", label: "Penggajian", icon: Banknote, group: "Keuangan" },
  { to: "/menu", label: "Menu & Harga", icon: Tags, group: "Kelola" },
  { to: "/stylist", label: "Stylist", icon: Scissors, group: "Kelola" },
  { to: "/whatsapp", label: "WhatsApp", icon: MessageCircle, group: "Kelola" },
];

/** Menu WhatsApp hanya muncul bila gateway diatur di server. */
export function visibleNav(whatsappEnabled: boolean) {
  return navItems.filter((item) => item.to !== "/whatsapp" || whatsappEnabled);
}

/**
 * Bottom nav HP: 4 item untuk Owner (DESIGN.md: Kasir · Reservasi · Pelanggan · Dashboard);
 * sisanya, termasuk Tutup Kasir, ada di "Lainnya".
 */
export const BOTTOM_NAV_PATHS = ["/kasir", "/reservasi", "/member", "/dashboard"];
