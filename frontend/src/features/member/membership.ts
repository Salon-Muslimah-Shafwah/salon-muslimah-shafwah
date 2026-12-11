import { voucherLastDay } from "@/features/kasir/voucher";
import { formatDate } from "@/lib/format";
import type { BirthdayVoucherStatus, Customer } from "@/types/api";

/** Tanggal lahir terkunci 365 hari setelah diisi/diubah (sama dengan backend). */
export const BIRTH_DATE_LOCK_DAYS = 365;

export function isMember(customer: Pick<Customer, "memberSince">) {
  return !!customer.memberSince;
}

function addDays(day: string, days: number) {
  return new Date(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

/**
 * Tanggal tanggal lahir boleh diubah lagi, atau null bila boleh sekarang.
 * Mengisi dari kosong dan koreksi di hari yang sama selalu boleh.
 */
export function birthDateLockedUntil(
  customer: Pick<Customer, "birthDate" | "birthDateChangedAt">,
  today: string,
) {
  if (!customer.birthDate || !customer.birthDateChangedAt) return null;
  const changed = customer.birthDateChangedAt.slice(0, 10);
  if (changed === today) return null;
  const until = addDays(changed, BIRTH_DATE_LOCK_DAYS);
  return until > today ? until : null;
}

/** Kasir menawarkan voucher bila masa voucher berjalan atau voucher ultah masih aktif. */
export function offersBirthdayVoucher(status: BirthdayVoucherStatus | null) {
  return !!status?.member && (status.eligible || status.voucher?.status === "ACTIVE");
}

export type VoucherTone = "active" | "ready" | "waiting" | "off";

/** Ringkasan voucher ulang tahun untuk kartu Keanggotaan di detail pelanggan. */
export function birthdayVoucherSummary(status: BirthdayVoucherStatus): {
  tone: VoucherTone;
  title: string;
  detail: string | null;
} {
  const next = status.next ? formatDate(status.next) : null;
  const nextDetail =
    status.basis === "anniversary"
      ? `Berikutnya mulai ${next ?? "—"} (1 tahun jadi member), karena tanggal lahir belum diisi.`
      : next && `Berikutnya mulai ${next}, tepat di hari ulang tahun.`;
  if (status.reason === "general")
    return {
      tone: "off",
      title: "Pelanggan Umum tidak mendapat voucher ulang tahun",
      detail: null,
    };
  if (!status.member)
    return {
      tone: "off",
      title: "Voucher ulang tahun khusus member",
      detail: "Jadikan member supaya dapat voucher ulang tahun.",
    };
  const voucher = status.voucher;
  if (voucher?.status === "ACTIVE")
    return {
      tone: "active",
      title: "Voucher ulang tahun aktif",
      detail: `Berlaku s/d ${formatDate(voucherLastDay(voucher.expiresAt))}. Pakai di Kasir.`,
    };
  if (status.reason === "no-template")
    return { tone: "off", title: "Voucher ulang tahun belum diatur", detail: null };
  if (status.reason === "inactive-template")
    return { tone: "off", title: "Voucher ulang tahun sedang dinonaktifkan", detail: null };
  if (status.eligible && status.window)
    return {
      tone: "ready",
      title: "Sedang masa voucher ulang tahun",
      detail: `${formatDate(status.window.start)} – ${formatDate(status.window.end)}. Terbitkan dari Kasir saat member datang.`,
    };
  if (voucher)
    return {
      tone: "waiting",
      title:
        voucher.status === "USED"
          ? "Voucher ulang tahun tahun ini sudah dipakai"
          : "Voucher ulang tahun tahun ini sudah kedaluwarsa",
      detail: nextDetail,
    };
  return {
    tone: "waiting",
    title: next ? `Voucher berikutnya mulai ${next}` : "Belum ada jadwal voucher",
    detail:
      status.basis === "anniversary"
        ? "Tanggal lahir belum diisi, jadi voucher diberikan di ulang tahun keanggotaan."
        : "Mulai hari ulang tahun, berlaku 30 hari.",
  };
}
