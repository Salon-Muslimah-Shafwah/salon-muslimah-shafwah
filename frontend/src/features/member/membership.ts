import { voucherLastDay } from "@/features/kasir/voucher";
import { formatDate } from "@/lib/format";
import type {
  BirthdayVoucherStatus,
  Customer,
  MembershipState,
  MembershipStatus,
} from "@/types/api";
import { callName } from "./segment";

/** Tanggal lahir terkunci 365 hari setelah diisi/diubah (sama dengan backend). */
export const BIRTH_DATE_LOCK_DAYS = 365;

/** Sudah tercatat sebagai member (masih berlaku atau sudah berakhir). */
export function isMember(customer: Pick<Customer, "memberSince">) {
  return !!customer.memberSince;
}

function addDays(day: string, days: number) {
  return new Date(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

/** 14 hari terakhir masa member berstatus "segera berakhir" (sama dengan backend). */
export const MEMBERSHIP_REMINDER_DAYS = 14;
type MembershipDates = Pick<Customer, "memberSince" | "memberUntil">;

/** Tambah bulan; tanggal yang tidak ada dijepit ke akhir bulan (sama dengan backend). */
export function addMonths(day: string, months: number) {
  const [year, month, date] = day.split("-").map(Number);
  const index = year * 12 + (month - 1) + months;
  const targetYear = Math.floor(index / 12);
  const targetMonth = index % 12;
  const lastDate = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  return new Date(Date.UTC(targetYear, targetMonth, Math.min(date, lastDate)))
    .toISOString()
    .slice(0, 10);
}

/** Hari terakhir periode `months` bulan yang dimulai `start`. */
export function periodEnd(start: string, months: number) {
  return addDays(addMonths(start, months), -1);
}

export function membershipStatus(customer: MembershipDates, today: string): MembershipStatus {
  if (!customer.memberSince) return { state: "none", daysLeft: null };
  if (!customer.memberUntil) return { state: "active", daysLeft: null };
  const daysLeft = Math.round(
    (Date.parse(`${customer.memberUntil}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) /
      86_400_000,
  );
  if (daysLeft < 0) return { state: "expired", daysLeft: null };
  return { state: daysLeft < MEMBERSHIP_REMINDER_DAYS ? "expiring" : "active", daysLeft };
}

/** Benefit member (voucher ulang tahun, nanti diskon) hanya saat masih berlaku. */
export function hasMemberBenefits(customer: MembershipDates, today: string) {
  const { state } = membershipStatus(customer, today);
  return state === "active" || state === "expiring";
}

/**
 * Masa member setelah daftar/perpanjang: masih berlaku → disambung dari hari setelah tanggal
 * berakhir; belum/sudah berakhir → mulai hari ini.
 */
export function nextPeriod(customer: MembershipDates, today: string, months: number) {
  if (hasMemberBenefits(customer, today) && customer.memberUntil) {
    const start = addDays(customer.memberUntil, 1);
    return { start, end: periodEnd(start, months), extends: true };
  }
  return { start: today, end: periodEnd(today, months), extends: false };
}

export type MembershipBadgeVariant = "success" | "warning" | "secondary";
const BADGE: Record<Exclude<MembershipState, "none">, MembershipBadgeVariant> = {
  active: "success",
  expiring: "warning",
  expired: "secondary",
};

/** Teks badge status member; null untuk pelanggan biasa. `compact` untuk tempat sempit. */
export function membershipBadge(status: MembershipStatus, compact = false) {
  if (status.state === "none") return null;
  const text =
    status.state === "active"
      ? "Member"
      : status.state === "expired"
        ? compact
          ? "Berakhir"
          : "Member berakhir"
        : status.daysLeft === 0
          ? compact
            ? "Habis hari ini"
            : "Berakhir hari ini"
          : compact
            ? `${status.daysLeft} hari lagi`
            : `Member · ${status.daysLeft} hari lagi`;
  return { text, variant: BADGE[status.state] };
}

/** Keterangan masa berlaku di kartu Keanggotaan dan Kasir. */
export function membershipNote(customer: MembershipDates, status: MembershipStatus) {
  const until = customer.memberUntil ? formatDate(customer.memberUntil) : null;
  if (status.state === "none" || !until) return null;
  if (status.state === "expired") return `Berakhir ${until}. Benefit member tidak berlaku lagi.`;
  if (status.state === "expiring")
    return status.daysLeft === 0
      ? `Berakhir hari ini (${until}). Tawarkan perpanjangan.`
      : `Berakhir ${until}, ${status.daysLeft} hari lagi. Tawarkan perpanjangan.`;
  return `Berlaku s/d ${until}`;
}

/** Pesan WhatsApp pengingat perpanjangan; tanpa janji promo. */
export function renewalReminderText(name: string, customer: MembershipDates, today: string) {
  const status = membershipStatus(customer, today);
  const until = customer.memberUntil ? formatDate(customer.memberUntil) : "";
  const opening = `Assalamu'alaikum Kak ${callName(name)}, ini dari Salon Muslimah Shafwah.`;
  const body =
    status.state === "expired"
      ? `Keanggotaan member Kakak sudah berakhir pada ${until}. Kalau ingin melanjutkan, Kakak bisa memperpanjangnya saat berkunjung berikutnya.`
      : `Keanggotaan member Kakak berlaku sampai ${until}. Kakak bisa memperpanjangnya saat berkunjung berikutnya.`;
  return `${opening} ${body} Terima kasih.`;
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

/**
 * Kasir menawarkan voucher bila member yang masih berlaku sedang di masa voucher, atau voucher
 * ultah yang sudah terbit masih aktif (tetap boleh dipakai walau keanggotaan sudah berakhir).
 */
export function offersBirthdayVoucher(status: BirthdayVoucherStatus | null) {
  return !!status && ((status.member && status.eligible) || status.voucher?.status === "ACTIVE");
}

export type VoucherTone = "active" | "ready" | "waiting" | "off";

/** Ringkasan voucher ulang tahun untuk kartu Keanggotaan di detail pelanggan. */
export function birthdayVoucherSummary(status: BirthdayVoucherStatus): {
  tone: VoucherTone;
  title: string;
  detail: string | null;
} {
  const next = status.next ? formatDate(status.next) : null;
  // Masa voucher berikutnya jatuh setelah keanggotaan berakhir: hanya berlaku bila diperpanjang.
  const afterExpiry =
    status.member && status.next && status.memberUntil && status.next > status.memberUntil
      ? `Perlu perpanjang member dulu, karena keanggotaan berakhir ${formatDate(status.memberUntil)}.`
      : null;
  const nextDetail =
    afterExpiry ??
    (status.basis === "anniversary"
      ? `Berikutnya mulai ${next ?? "—"} (1 tahun jadi member), karena tanggal lahir belum diisi.`
      : next && `Berikutnya mulai ${next}, tepat di hari ulang tahun.`);
  const voucher = status.voucher;
  if (status.reason === "general")
    return {
      tone: "off",
      title: "Pelanggan Umum tidak mendapat voucher ulang tahun",
      detail: null,
    };
  if (status.reason === "member-expired" && voucher?.status !== "ACTIVE")
    return {
      tone: "off",
      title: "Voucher ulang tahun berhenti",
      detail: "Keanggotaan sudah berakhir. Perpanjang supaya dapat voucher ulang tahun lagi.",
    };
  if (!status.member && status.reason !== "member-expired")
    return {
      tone: "off",
      title: "Voucher ulang tahun khusus member",
      detail: "Jadikan member supaya dapat voucher ulang tahun.",
    };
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
      afterExpiry ??
      (status.basis === "anniversary"
        ? "Tanggal lahir belum diisi, jadi voucher diberikan di ulang tahun keanggotaan."
        : "Mulai hari ulang tahun, berlaku 30 hari."),
  };
}
