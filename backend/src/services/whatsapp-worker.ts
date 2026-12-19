import { db } from "../db.js";
import { addDays, dateValue, wallTime } from "../lib/rules.js";
import { QUEUE_MAX_HOURS, reminderOpen, reminderText } from "../lib/whatsapp-messages.js";
import { appointmentInclude, cancelOverdue, messageAppointment } from "./appointments.js";
import { GatewayError, gatewayStatus, sendWhatsapp, whatsappConfig } from "./whatsapp-gateway.js";
import { localNow, messageProblem, queueAppointmentMessage, whatsappSettings } from "./whatsapp.js";

const IDLE_MS = 5_000;
const WAITING_MS = 15_000;
const REMINDER_CHECK_MS = 60_000;
/** Jeda acak antarpesan: kiriman beruntun tanpa jeda adalah ciri spam. */
const GAP_MS = [10_000, 20_000] as const;
const REMINDER_GAP_MS = [30_000, 60_000] as const;
/** SENDING selama ini berarti proses mati di tengah pengiriman. */
const STUCK_MINUTES = 2;

const UNCERTAIN = "Tidak ada kepastian terkirim. Cek chat di WhatsApp sebelum mengirim ulang.";

/**
 * Pengingat H-1 untuk reservasi Dikonfirmasi besok. Dilewati bila reservasinya baru dibuat hari ini
 * atau pelanggannya sudah dikirimi pesan lain hari ini.
 */
export async function queueReminders(now = new Date()) {
  if (!whatsappConfig()) return 0;
  const settings = await whatsappSettings();
  const { day, clock } = localNow(now);
  if (!settings.sendReminder || !reminderOpen(clock, settings.reminderTime)) return 0;
  const start = dateValue(day);
  const visitDate = dateValue(addDays(day, 1));
  const rows = await db.appointment.findMany({
    where: {
      status: "CONFIRMED",
      visitDate,
      createdAt: { lt: start },
      messages: {
        none: {
          OR: [
            { kind: "REMINDER", visitDate },
            { status: { in: ["PENDING", "SENDING"] } },
            { status: "SENT", finishedAt: { gte: start } },
          ],
        },
      },
    },
    include: appointmentInclude,
    orderBy: [{ visitTime: "asc" }, { id: "asc" }],
  });
  for (const row of rows) {
    const appointment = messageAppointment(row);
    await queueAppointmentMessage(db, "REMINDER", appointment, reminderText(appointment), now);
  }
  return rows.length;
}

/** sent/failed = gateway sudah dihubungi, jadi beri jeda. waiting = gateway belum siap. */
export type Step = "idle" | "waiting" | "dropped" | "sent" | "failed";

/** Memproses paling banyak satu pesan. Pengingat mengalah pada pesan yang ditunggu pelanggan. */
export async function sendNext(now = new Date(), includeReminders = true): Promise<Step> {
  if (!whatsappConfig()) return "idle";
  const at = wallTime(now);
  const finish = (status: string, reason: string | null) => ({ status, reason, finishedAt: at });
  await db.whatsappMessage.updateMany({
    where: {
      status: "SENDING",
      queuedAt: { lt: new Date(at.getTime() - STUCK_MINUTES * 60_000) },
    },
    data: finish("FAILED", UNCERTAIN),
  });
  const find = (reminder: boolean) =>
    db.whatsappMessage.findFirst({
      where: { status: "PENDING", kind: reminder ? "REMINDER" : { not: "REMINDER" } },
      include: { appointment: { select: { status: true, visitDate: true, visitTime: true } } },
      orderBy: { id: "asc" },
    });
  const message = (await find(false)) ?? (includeReminders ? await find(true) : null);
  if (!message) return "idle";

  const expired = message.queuedAt.getTime() < at.getTime() - QUEUE_MAX_HOURS * 3_600_000;
  const problem = expired
    ? `Menunggu lebih dari ${QUEUE_MAX_HOURS} jam.`
    : await messageProblem(message, now);
  if (problem) {
    await db.whatsappMessage.updateMany({
      where: { id: message.id, status: "PENDING" },
      data: finish("SKIPPED", problem),
    });
    return "dropped";
  }

  const gateway = await gatewayStatus();
  if (gateway.state !== "CONNECTED" || gateway.restriction) return "waiting";

  // queuedAt dipakai sebagai waktu mulai kirim, untuk mengenali pengiriman yang terputus.
  const claimed = await db.whatsappMessage.updateMany({
    where: { id: message.id, status: "PENDING" },
    data: { status: "SENDING", queuedAt: at },
  });
  if (!claimed.count) return "dropped";
  const update = (data: object) => db.whatsappMessage.update({ where: { id: message.id }, data });
  try {
    await sendWhatsapp(message.phoneNumber, message.body);
    await update(finish("SENT", null));
    return "sent";
  } catch (error) {
    const kind = error instanceof GatewayError ? error.kind : "UNCERTAIN";
    // Isi pesan dan nomor pelanggan tidak ikut dicatat.
    console.error(
      `whatsapp: pesan ${message.id} gagal (${error instanceof GatewayError ? error.message : "galat tak dikenal"})`,
    );
    if (kind === "OFFLINE") {
      await update({ status: "PENDING", queuedAt: message.queuedAt });
      return "waiting";
    }
    const reasons = {
      UNCERTAIN,
      RESTRICTED: "WhatsApp sedang membatasi nomor salon. Kabari pelanggan secara manual.",
      REJECTED: "Ditolak gateway WhatsApp.",
      UNKNOWN_NUMBER: "Nomor ini tidak terdaftar di WhatsApp.",
    };
    await update(finish("FAILED", reasons[kind]));
    return "failed";
  }
}

const between = ([min, max]: readonly [number, number]) => min + Math.random() * (max - min);

/** Dijalankan dari index.ts, bukan createApp, supaya tes tidak pernah mengirim. */
export function startWhatsappWorker() {
  let stopped = false;
  let timer: NodeJS.Timeout | undefined;
  let running: Promise<void> = Promise.resolve();
  let nextReminderCheck = 0;
  let nextReminderSend = 0;

  async function tick() {
    let delay = IDLE_MS;
    try {
      if (Date.now() >= nextReminderCheck) {
        nextReminderCheck = Date.now() + REMINDER_CHECK_MS;
        await cancelOverdue();
        await queueReminders();
      }
      const step = await sendNext(new Date(), Date.now() >= nextReminderSend);
      if (step === "waiting") delay = WAITING_MS;
      if (step === "dropped") delay = 0;
      if (step === "sent" || step === "failed") {
        delay = between(GAP_MS);
        nextReminderSend = Date.now() + between(REMINDER_GAP_MS);
      }
    } catch (error) {
      console.error(`whatsapp: antrean gagal (${error instanceof Error ? error.name : "galat"})`);
      delay = WAITING_MS;
    }
    schedule(delay);
  }
  function schedule(delay: number) {
    if (stopped) return;
    timer = setTimeout(() => {
      running = tick();
    }, delay);
  }
  schedule(0);
  return async () => {
    stopped = true;
    clearTimeout(timer);
    await running;
  };
}
