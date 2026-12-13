import { addDays, normalizePhone } from "./rules.js";

export const WHATSAPP_KINDS = [
  "CONFIRMED",
  "CANCELLED",
  "RESCHEDULED",
  "REMINDER",
  "TEST",
] as const;
export type WhatsappKind = (typeof WHATSAPP_KINDS)[number];
export const WHATSAPP_STATUSES = ["PENDING", "SENDING", "SENT", "FAILED", "SKIPPED"] as const;

/** Pengingat H-1 tidak dikirim malam hari, walau server sempat mati sejak pagi. */
export const REMINDER_LAST_TIME = "20:00";
/** Pesan yang tertahan lebih lama dari ini (gateway mati) tidak dikirim lagi. */
export const QUEUE_MAX_HOURS = 12;

const SALON = "Salon Muslimah Shafwah";
/**
 * Alasan bawaan dialog Batalkan yang boleh disebut ke pelanggan. Catatan kasir ("Jadwal penuh: …") dan
 * alasan bebas hanya untuk salon.
 */
const SHARED_REASONS = ["Jadwal penuh", "Stylist berhalangan"];
const CUSTOMER_CANCELLED = "Pelanggan membatalkan";

const longDay = new Intl.DateTimeFormat("id-ID", {
  weekday: "long",
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

export interface Visit {
  /** YYYY-MM-DD */
  date: string;
  /** HH:MM */
  time: string;
}
export interface MessageAppointment extends Visit {
  code: string;
  customerName: string;
  status: "NEW" | "CONFIRMED" | "DONE" | "CANCELLED";
  services: string[];
  staffName: string | null;
  cancelReason: string | null;
}

function greeting(name: string) {
  return `Halo Kak ${name.trim().split(/\s+/)[0]},`;
}

function schedule(visit: Visit) {
  return `${longDay.format(new Date(`${visit.date}T00:00:00Z`))} pukul ${visit.time.replace(":", ".")}`;
}

/** Teks sesuai status reservasi; dipakai pesan otomatis dan tombol WhatsApp manual. */
export function statusText(appointment: MessageAppointment, rejected = false) {
  const who = greeting(appointment.customerName);
  const booking = `reservasi ${appointment.code} di ${SALON} untuk ${schedule(appointment)}`;
  const services = appointment.services.join(", ");
  if (appointment.status === "CANCELLED") {
    const again = "Balas pesan ini bila ingin memilih jadwal lain.";
    const reason = (appointment.cancelReason ?? "").split(":")[0].trim();
    if (reason === CUSTOMER_CANCELLED)
      return `${who} ${booking} sudah kami batalkan sesuai permintaan Kakak. ${again}`;
    const shared = SHARED_REASONS.includes(reason) ? ` (${reason.toLowerCase()})` : "";
    return rejected
      ? `${who} mohon maaf, ${booking} belum bisa kami terima${shared}. ${again}`
      : `${who} mohon maaf, ${booking} terpaksa kami batalkan${shared}. ${again}`;
  }
  if (appointment.status === "NEW")
    return `${who} kami sudah menerima ${booking} (${services}). Apakah jadwal ini masih sesuai?`;
  return `${who} ${booking} (${services}) sudah kami konfirmasi. Sampai bertemu di salon.`;
}

/** Setelah Ubah Jadwal: menyebut jadwal lama dan barunya. */
export function rescheduleText(before: Visit, after: MessageAppointment) {
  const stylist = after.staffName ? `dengan ${after.staffName}` : "dengan stylist yang tersedia";
  const moved = before.date !== after.date || before.time !== after.time;
  const change = moved
    ? `dipindah dari ${schedule(before)} ke ${schedule(after)}${after.staffName ? ` ${stylist}` : ""}`
    : `untuk ${schedule(after)} sekarang ${stylist}`;
  return `${greeting(after.customerName)} reservasi ${after.code} di ${SALON} ${change}. Balas pesan ini bila jadwalnya kurang cocok.`;
}

export function reminderText(appointment: MessageAppointment) {
  return `${greeting(appointment.customerName)} kami mengingatkan reservasi ${appointment.code} di ${SALON} besok, ${schedule(appointment)} (${appointment.services.join(", ")}). Balas pesan ini bila ingin mengubah jadwal. Sampai bertemu di salon.`;
}

export const TEST_TEXT = `Pesan uji dari aplikasi ${SALON}. Bila pesan ini sampai, pesan otomatis sudah bisa dipakai.`;

/** Sudah waktunya mengirim pengingat H-1: dari jam yang diatur sampai sebelum malam. */
export function reminderOpen(clock: string, reminderTime: string) {
  return clock >= reminderTime && clock < REMINDER_LAST_TIME;
}

/**
 * Alasan pesan tidak lagi cocok dengan reservasinya, atau null bila masih benar. Diperiksa tepat
 * sebelum dikirim: konfirmasi yang keburu dibatalkan atau dipindah tidak ikut terkirim.
 */
export function staleReason(
  message: Visit & { kind: WhatsappKind },
  appointment: Visit & { status: MessageAppointment["status"] },
  now: { day: string; clock: string },
) {
  const expected: Record<WhatsappKind, MessageAppointment["status"][]> = {
    CONFIRMED: ["CONFIRMED"],
    REMINDER: ["CONFIRMED"],
    RESCHEDULED: ["NEW", "CONFIRMED"],
    CANCELLED: ["CANCELLED"],
    TEST: [],
  };
  if (!expected[message.kind].includes(appointment.status))
    return "Status reservasinya sudah berubah.";
  if (message.date !== appointment.date || message.time !== appointment.time)
    return "Jadwalnya sudah diubah.";
  if (message.date < now.day || (message.date === now.day && message.time <= now.clock))
    return "Jadwalnya sudah lewat.";
  if (message.kind === "REMINDER") {
    if (message.date !== addDays(now.day, 1)) return "Sudah bukan sehari sebelum jadwalnya.";
    if (now.clock >= REMINDER_LAST_TIME) return "Sudah terlalu malam untuk pengingat.";
  }
  return null;
}

/** Mode uji (bawaan) hanya mengirim ke nomor yang didaftarkan di server. */
export function blockedReason(
  phone: string,
  config: { mode: "test" | "live"; testNumbers: string[] },
) {
  if (config.mode === "live" || config.testNumbers.includes(normalizePhone(phone))) return null;
  return "Mode uji: hanya dikirim ke nomor uji.";
}
