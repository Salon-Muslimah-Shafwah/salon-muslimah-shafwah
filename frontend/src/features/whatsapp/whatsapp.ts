import type {
  Appointment,
  WhatsappKind,
  WhatsappMessage,
  WhatsappMessageStatus,
  WhatsappOverview,
} from "@/types/api";

export const KIND_LABEL: Record<WhatsappKind, string> = {
  REQUEST: "Minta konfirmasi",
  CONFIRMED: "Reservasi diterima",
  CANCELLED: "Ditolak atau dibatalkan",
  RESCHEDULED: "Jadwal diubah",
  REMINDER: "Pengingat H-1",
  TEST: "Pesan uji",
};

export const MESSAGE_LABEL: Record<WhatsappMessageStatus, string> = {
  PENDING: "Menunggu",
  SENDING: "Mengirim",
  SENT: "Terkirim",
  FAILED: "Gagal",
  SKIPPED: "Tidak dikirim",
};

export const MESSAGE_BADGE = {
  PENDING: "warning",
  SENDING: "info",
  SENT: "success",
  FAILED: "danger",
  SKIPPED: "secondary",
} as const satisfies Record<WhatsappMessageStatus, string>;

export function inQueue(message: WhatsappMessage | null | undefined) {
  return message?.status === "PENDING" || message?.status === "SENDING";
}

const jakarta = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Jakarta",
});
const jakartaDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" });

/** "14.05" untuk hari ini, selain itu "13 Des 14.05". */
export function messageTime(value: string, now = new Date()) {
  const date = new Date(value);
  const parts = Object.fromEntries(
    jakarta.formatToParts(date).map((part) => [part.type, part.value]),
  );
  const clock = `${parts.hour}.${parts.minute}`;
  return jakartaDay.format(date) === jakartaDay.format(now)
    ? clock
    : `${parts.day} ${parts.month} ${clock}`;
}

/** Baris status di kartu reservasi. */
export function messageSummary(message: WhatsappMessage, now = new Date()) {
  if (inQueue(message)) return "Pesan WhatsApp menunggu dikirim";
  if (message.status === "SENT")
    return message.kind === "REMINDER"
      ? `Pengingat WhatsApp terkirim ${messageTime(message.at, now)}`
      : `Kabar WhatsApp terkirim ${messageTime(message.at, now)}`;
  const reason = message.reason ? ` ${message.reason}` : "";
  return message.status === "FAILED"
    ? `WhatsApp gagal terkirim.${reason}`
    : `WhatsApp tidak dikirim.${reason}`;
}

/** Gateway siap mengirim: nomor sudah login dan tidak sedang dibatasi WhatsApp. */
export function canSend(overview: WhatsappOverview) {
  return overview.state === "CONNECTED" && !overview.restriction;
}

/**
 * Keterangan setelah kasir mengubah reservasi. `manual` = pelanggan belum tentu terkabari, jadi
 * tombol WhatsApp manual perlu ditawarkan. null = tidak ada pesan otomatis untuk perubahan ini.
 */
export function automaticNotice(
  before: Pick<Appointment, "whatsapp">,
  saved: Pick<Appointment, "whatsapp">,
  overview: WhatsappOverview | null,
): { text: string; manual: boolean } | null {
  const message = saved.whatsapp;
  if (!message || message.id === before.whatsapp?.id) return null;
  if (message.status === "SKIPPED")
    return { text: `WhatsApp tidak dikirim. ${message.reason ?? ""}`.trim(), manual: true };
  if (overview && !canSend(overview))
    return { text: "Pesan menunggu di antrean karena WhatsApp belum siap.", manual: true };
  return { text: "Pelanggan dikabari otomatis lewat WhatsApp.", manual: false };
}

/** Jam pengingat yang bisa dipilih, "08:00"–"18:00". */
export const REMINDER_TIMES = Array.from(
  { length: 11 },
  (_, index) => `${String(index + 8).padStart(2, "0")}:00`,
);

/** Jeda muat ulang status: rapat saat menunggu scan, longgar saat semuanya diam. */
export function pollInterval(overview: WhatsappOverview) {
  if (["STARTING", "SCAN", "PASSKEY"].includes(overview.state)) return 3_000;
  return overview.counts.pending && canSend(overview) ? 5_000 : 30_000;
}
