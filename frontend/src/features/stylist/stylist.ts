import { isValidPhone, normalizePhone } from "@/features/reservasi/appointment";
import type { Id, Staff } from "@/types/api";

/** Isi `POST /staff` dan `PATCH /staff/:id` (skema lengkap, bukan sebagian). */
export interface StylistInput {
  name: string;
  active: boolean;
  phoneNumber: string | null;
  role: string | null;
}

export interface StylistErrors {
  name?: string;
  phone?: string;
}

const DEFAULT_ROLE = "Stylist";

/** Data lama bisa berisi `null`; Kasir menganggapnya aktif, jadi di sini juga. */
export function isActive(staff: Pick<Staff, "active">) {
  return staff.active !== false;
}

/** Aktif dulu, lalu urut nama. */
export function sortStylists(staff: Staff[]) {
  return [...staff].sort(
    (a, b) => Number(isActive(b)) - Number(isActive(a)) || a.name.localeCompare(b.name, "id"),
  );
}

const nameKey = (name: string) => name.trim().replace(/\s+/g, " ").toLowerCase();

export function stylistInput(
  draft: { name: string; phone: string },
  current: Staff | null,
  all: Staff[],
): { ok: true; input: StylistInput } | { ok: false; errors: StylistErrors } {
  const errors: StylistErrors = {};
  const name = draft.name.trim().replace(/\s+/g, " ");
  const phone = normalizePhone(draft.phone);
  const twin = all.find((item) => item.id !== current?.id && nameKey(item.name) === nameKey(name));

  if (!name) errors.name = "Isi nama stylist.";
  else if (name.length > 255) errors.name = "Nama maksimal 255 karakter.";
  else if (twin)
    errors.name = isActive(twin)
      ? `Sudah ada stylist bernama ${twin.name}. Beri pembeda, mis. nama belakang.`
      : `${twin.name} sudah ada tapi nonaktif. Aktifkan lagi dari daftar.`;

  // Nomor lama yang tidak diubah tidak dipaksa mengikuti format baru.
  const unchanged = !!current && phone === normalizePhone(current.phoneNumber ?? "");
  if (phone && !unchanged && !isValidPhone(phone))
    errors.phone = "Nomor harus diawali 08 dan 10–14 digit.";

  if (errors.name || errors.phone) return { ok: false, errors };
  return {
    ok: true,
    input: {
      name,
      active: current ? isActive(current) : true,
      phoneNumber: phone || null,
      role: current ? current.role : DEFAULT_ROLE,
    },
  };
}

/** Data lengkap stylist dengan status baru. */
export function toggledStylist(staff: Staff, active: boolean): StylistInput {
  return { name: staff.name, active, phoneNumber: staff.phoneNumber, role: staff.role };
}

export function activeCount(staff: Staff[], except?: Id) {
  return staff.filter((item) => isActive(item) && item.id !== except).length;
}
