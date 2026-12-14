import type { VisitSource } from "@/features/kasir/cart";
import { defaultPrice, type MenuItem } from "@/features/kasir/pricing";
import { formatPriceRange } from "@/lib/format";
import type {
  Appointment,
  AppointmentChoice,
  AppointmentInput,
  AppointmentOptions,
  AppointmentSource,
  AppointmentStatus,
  Id,
} from "@/types/api";

export const STATUS_ORDER: AppointmentStatus[] = ["NEW", "CONFIRMED", "DONE", "CANCELLED"];

export const STATUS_LABEL: Record<AppointmentStatus, string> = {
  NEW: "Baru",
  CONFIRMED: "Dikonfirmasi",
  DONE: "Selesai",
  CANCELLED: "Dibatalkan",
};

export const STATUS_BADGE = {
  NEW: "warning",
  CONFIRMED: "info",
  DONE: "success",
  CANCELLED: "secondary",
} as const satisfies Record<AppointmentStatus, string>;

export const SOURCE_LABEL: Record<AppointmentSource, string> = {
  FORM: "Formulir Web",
  CHATBOT: "Chatbot",
  WHATSAPP: "WhatsApp",
  GOOGLE_MAPS: "Google Maps",
  PHONE: "Telepon",
};

/** Sumber yang dicatat kasir sendiri (formulir dan chatbot masuk otomatis). */
export const STAFF_SOURCES = ["WHATSAPP", "GOOGLE_MAPS", "PHONE"] as const;
export type StaffSource = (typeof STAFF_SOURCES)[number];

export const CANCEL_REASONS = [
  "Jadwal penuh",
  "Stylist berhalangan",
  "Pelanggan membatalkan",
  "Lainnya",
] as const;

export const MAX_CHOICES = 10;

/** Jam yang boleh dicatat kasir, sama dengan backend. */
export const STAFF_TIME = /^(0[7-9]|1\d|20):(00|15|30|45)$/;
export const STAFF_TIME_HINT = "Jam antara 07.00–20.45, kelipatan 15 menit.";

export function isOpen(status: AppointmentStatus) {
  return status === "NEW" || status === "CONFIRMED";
}

/** Sumber kunjungan di Kasir (dicatat di catatan transaksi). */
export function visitSourceFor(source: AppointmentSource): VisitSource {
  if (source === "GOOGLE_MAPS") return "Reservasi Google Maps";
  if (source === "WHATSAPP" || source === "PHONE") return "Reservasi WhatsApp";
  return "Formulir Web";
}

// ---------------------------------------------------------------------------
// Nomor WhatsApp

/** "+62 812-3456-7890", "812…" → "0812…" (sama dengan backend). */
export function normalizePhone(value: string) {
  const digits = value.replace(/\D/g, "");
  if (digits.startsWith("62")) return `0${digits.slice(2)}`;
  if (digits.startsWith("8")) return `0${digits}`;
  return digits;
}

export function isValidPhone(value: string) {
  return /^08\d{8,12}$/.test(normalizePhone(value));
}

/** "0812…" → "62812…" untuk wa.me. */
export function whatsappNumber(phone: string) {
  const local = normalizePhone(phone);
  return local.startsWith("0") ? `62${local.slice(1)}` : local;
}

// ---------------------------------------------------------------------------
// Tanggal dan jam (tanggal kalender YYYY-MM-DD, dihitung di UTC supaya tidak bergeser)

const longDay = new Intl.DateTimeFormat("id-ID", {
  weekday: "long",
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
const shortDay = new Intl.DateTimeFormat("id-ID", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});
const weekdayShort = new Intl.DateTimeFormat("id-ID", { weekday: "short", timeZone: "UTC" });
const monthShort = new Intl.DateTimeFormat("id-ID", { month: "short", timeZone: "UTC" });
const monthLong = new Intl.DateTimeFormat("id-ID", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

const utc = (date: string) => new Date(`${date}T00:00:00Z`);
const iso = (date: Date) => date.toISOString().slice(0, 10);

/** "Kamis, 3 Des 2026" */
export function dayLabel(date: string) {
  return longDay.format(utc(date));
}

/** "Kam, 3 Des" */
export function shortDayLabel(date: string) {
  return shortDay.format(utc(date));
}

/** Untuk chip tanggal: { weekday: "Kam", day: "3", month: "Des" }. */
export function dayParts(date: string) {
  const value = utc(date);
  return {
    weekday: weekdayShort.format(value).replace(/\.$/, ""),
    day: String(value.getUTCDate()),
    month: monthShort.format(value).replace(/\.$/, ""),
  };
}

/** "09:00" → "09.00" (penulisan jam Indonesia). */
export function timeLabel(time: string) {
  return time.replace(":", ".");
}

export function addDays(date: string, days: number) {
  return iso(new Date(utc(date).getTime() + days * 86400000));
}

/** Senin pada minggu yang memuat `date`. */
export function weekStart(date: string) {
  return addDays(date, -((utc(date).getUTCDay() + 6) % 7));
}

export function monthLabel(month: string) {
  const text = monthLong.format(utc(`${month}-01`));
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function shiftMonth(month: string, delta: number) {
  const [year, index] = month.split("-").map(Number);
  const value = new Date(Date.UTC(year, index - 1 + delta, 1));
  return iso(value).slice(0, 7);
}

/** Baris minggu (Senin–Minggu) untuk kalender bulan; sel di luar bulan bernilai null. */
export function monthGrid(month: string): (string | null)[][] {
  const first = utc(`${month}-01`);
  const lead = (first.getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  const cells: (string | null)[] = [
    ...Array<null>(lead).fill(null),
    ...Array.from({ length: days }, (_, index) => `${month}-${String(index + 1).padStart(2, "0")}`),
  ];
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, row) => cells.slice(row * 7, row * 7 + 7));
}

// ---------------------------------------------------------------------------
// Daftar

export function groupByTime(appointments: Appointment[]) {
  const groups: { time: string; items: Appointment[] }[] = [];
  for (const appointment of appointments) {
    const last = groups.at(-1);
    if (last?.time === appointment.time) last.items.push(appointment);
    else groups.push({ time: appointment.time, items: [appointment] });
  }
  return groups;
}

function firstName(name: string) {
  return name.trim().split(/\s+/)[0] ?? name;
}

/** Pesan WhatsApp sesuai status, dibuka lewat wa.me supaya kasir tinggal menekan Kirim. */
export function whatsappMessage(appointment: Appointment) {
  const who = `Halo Kak ${firstName(appointment.customerName)},`;
  const when = `${dayLabel(appointment.date)} pukul ${timeLabel(appointment.time)}`;
  const services = appointment.items.map((item) => item.title).join(", ");
  if (appointment.status === "CANCELLED")
    return `${who} mohon maaf, reservasi ${appointment.code} di Salon Muslimah Shafwah untuk ${when} belum bisa kami terima${appointment.cancelReason ? ` (${appointment.cancelReason})` : ""}. Balas pesan ini bila ingin memilih jadwal lain.`;
  if (appointment.status === "NEW")
    return `${who} kami sudah menerima reservasi ${appointment.code} di Salon Muslimah Shafwah untuk ${when} (${services}). Apakah jadwal ini masih sesuai?`;
  return `${who} reservasi ${appointment.code} di Salon Muslimah Shafwah untuk ${when} (${services}) sudah kami konfirmasi. Sampai bertemu di salon.`;
}

/** Pesan setelah Ubah Jadwal: menyebut jadwal lama dan barunya. */
export function rescheduleMessage(before: Appointment, after: Appointment) {
  const when = (value: Appointment) => `${dayLabel(value.date)} pukul ${timeLabel(value.time)}`;
  const stylist = after.staff ? ` dengan ${after.staff.name}` : "";
  const moved = before.date !== after.date || before.time !== after.time;
  const change = moved
    ? `dipindah dari ${when(before)} ke ${when(after)}${stylist}`
    : `untuk ${when(after)} sekarang ${stylist ? stylist.trim() : "dengan stylist yang tersedia"}`;
  return `Halo Kak ${firstName(after.customerName)}, reservasi ${after.code} di Salon Muslimah Shafwah ${change}. Balas pesan ini bila jadwalnya kurang cocok.`;
}

export function whatsappLink(appointment: Appointment, message = whatsappMessage(appointment)) {
  return `https://wa.me/${whatsappNumber(appointment.phoneNumber)}?text=${encodeURIComponent(message)}`;
}

// ---------------------------------------------------------------------------
// Pilihan layanan (kunci sama dengan MenuItem.key di Kasir: "t-<id>" / "p-<id>")

export function choiceKey(choice: AppointmentChoice) {
  return "treatmentId" in choice ? `t-${choice.treatmentId}` : `p-${choice.treatmentPackageId}`;
}

export function choicesFromKeys(keys: string[]): AppointmentChoice[] {
  return keys.map((key) =>
    key.startsWith("p-") ? { treatmentPackageId: key.slice(2) } : { treatmentId: key.slice(2) },
  );
}

type Priced = Pick<AppointmentOptions, "treatments" | "packages">;

/** Rentang harga satu pilihan; null bila harganya belum diisi di katalog. */
export function choiceBounds(key: string, options: Priced): [number, number] | null {
  const id = key.slice(2);
  if (key.startsWith("p-")) {
    const pack = options.packages.find((item) => item.id === id);
    return pack ? [pack.price, pack.price] : null;
  }
  const prices = options.treatments.find((item) => item.id === id)?.prices;
  if (!prices?.length) return null;
  return [Math.min(...prices), Math.max(...prices)];
}

/** "Rp 175.000" atau "Rp 175.000–225.000" untuk ringkasan; null bila tidak ada harga. */
export function estimateLabel(keys: string[], options: Priced) {
  let min = 0;
  let max = 0;
  let priced = false;
  for (const key of keys) {
    const bounds = choiceBounds(key, options);
    if (!bounds) continue;
    priced = true;
    min += bounds[0];
    max += bounds[1];
  }
  return priced ? formatPriceRange(min, max) : null;
}

export function choiceTitle(key: string, options: Priced) {
  const id = key.slice(2);
  return key.startsWith("p-")
    ? options.packages.find((item) => item.id === id)?.title
    : options.treatments.find((item) => item.id === id)?.title;
}

// ---------------------------------------------------------------------------
// Form (publik dan kasir)

export interface AppointmentDraft {
  /** Member yang dipilih kasir di Catat Reservasi; "" = pelanggan baru / formulir publik. */
  customerId: Id | "";
  customerName: string;
  phone: string;
  date: string;
  time: string;
  /** "" = bebas */
  staffId: Id | "";
  notes: string;
  keys: string[];
  consent: boolean;
}

export type DraftField = "customerName" | "phone" | "keys" | "date" | "time" | "consent";
export type DraftErrors = Partial<Record<DraftField, string>>;

/** Urutan field di layar, untuk menggulir ke galat pertama. */
export const FIELD_ORDER: DraftField[] = [
  "customerName",
  "phone",
  "date",
  "time",
  "keys",
  "consent",
];
/** Di formulir publik jadwal ada paling atas. */
export const PUBLIC_FIELD_ORDER: DraftField[] = [
  "date",
  "time",
  "customerName",
  "phone",
  "keys",
  "consent",
];

export function emptyDraft(date = ""): AppointmentDraft {
  return {
    customerId: "",
    customerName: "",
    phone: "",
    date,
    time: "",
    staffId: "",
    notes: "",
    keys: [],
    consent: false,
  };
}

/** Validasi yang sama dengan backend (publicAppointmentSchema / staffAppointmentSchema). */
export function appointmentInput(
  draft: AppointmentDraft,
  mode: "public" | "staff",
): { ok: true; input: AppointmentInput } | { ok: false; errors: DraftErrors } {
  const errors: DraftErrors = {};
  const customerName = draft.customerName.trim();
  if (!customerName) errors.customerName = "Isi nama lengkap.";
  else if (customerName.length > 100) errors.customerName = "Nama maksimal 100 karakter.";
  if (!draft.phone.trim()) errors.phone = "Isi nomor WhatsApp.";
  else if (!isValidPhone(draft.phone)) errors.phone = "Nomor WhatsApp belum valid.";
  if (!draft.keys.length) errors.keys = "Pilih minimal 1 layanan.";
  else if (draft.keys.length > MAX_CHOICES)
    errors.keys = `Maksimal ${MAX_CHOICES} layanan per reservasi.`;
  if (!draft.date) errors.date = "Pilih tanggal kunjungan.";
  if (!draft.time) errors.time = "Pilih jam kunjungan.";
  else if (mode === "staff" && !STAFF_TIME.test(draft.time)) errors.time = STAFF_TIME_HINT;
  if (mode === "public" && !draft.consent)
    errors.consent = "Centang persetujuan supaya admin bisa menghubungi Anda.";
  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    input: {
      customerName,
      phoneNumber: normalizePhone(draft.phone),
      date: draft.date,
      time: draft.time,
      staffId: draft.staffId || null,
      notes: draft.notes.trim() || null,
      items: choicesFromKeys([...new Set(draft.keys)]),
      // Hanya Catat Reservasi; skema publik menolak field ini.
      ...(mode === "staff" && draft.customerId ? { customerId: draft.customerId } : {}),
    },
  };
}

// ---------------------------------------------------------------------------
// Mulai Transaksi: isi keranjang Kasir dari reservasi

export function cartLinesFor(appointment: Appointment, menu: MenuItem[], staffIds: Set<Id>) {
  const byKey = new Map(menu.map((item) => [item.key, item]));
  const staffId =
    appointment.staffId && staffIds.has(appointment.staffId) ? appointment.staffId : null;
  const lines: { item: MenuItem; price: number | null; staffId: Id | null }[] = [];
  const missing: string[] = [];
  for (const choice of appointment.items) {
    const item = byKey.get(`${choice.treatmentType === "SINGLE" ? "t" : "p"}-${choice.refId}`);
    if (item) lines.push({ item, price: defaultPrice(item), staffId });
    else missing.push(choice.title);
  }
  return { lines, missing };
}
