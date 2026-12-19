import type { Prisma, WhatsappSetting } from "@prisma/client";
import type { z } from "zod";
import { db } from "../db.js";
import { allow, dateValue, DomainError, operations, wallTime, type Actor } from "../lib/rules.js";
import type {
  whatsappHistorySchema,
  whatsappSettingsSchema,
  whatsappTestSchema,
} from "../lib/validation.js";
import {
  blockedReason,
  staleReason,
  TEST_TEXT,
  type MessageAppointment,
  type Visit,
  type WhatsappKind,
} from "../lib/whatsapp-messages.js";
import {
  connectGateway,
  disconnectGateway,
  GatewayError,
  gatewayQr,
  gatewayStatus,
  whatsappConfig,
} from "./whatsapp-gateway.js";

type Tx = Prisma.TransactionClient;

const SWITCH = {
  REQUEST: "autoCancel",
  CONFIRMED: "sendConfirmed",
  CANCELLED: "sendCancelled",
  RESCHEDULED: "sendRescheduled",
  REMINDER: "sendReminder",
} as const satisfies Partial<Record<WhatsappKind, keyof WhatsappSetting>>;

/** Jam dinding WIB untuk aturan kirim. */
export function localNow(now = new Date()) {
  const iso = wallTime(now).toISOString();
  return { day: iso.slice(0, 10), clock: iso.slice(11, 16) };
}

export async function whatsappSettings(tx: Tx | typeof db = db) {
  const { sendConfirmed, sendCancelled, sendRescheduled, sendReminder, autoCancel, reminderTime } =
    await tx.whatsappSetting.findUniqueOrThrow({ where: { id: 1 } });
  return { sendConfirmed, sendCancelled, sendRescheduled, sendReminder, autoCancel, reminderTime };
}

export function kindEnabled(
  settings: Awaited<ReturnType<typeof whatsappSettings>>,
  kind: WhatsappKind,
) {
  return kind === "TEST" || settings[SWITCH[kind]];
}

/** Ringkasan pesan untuk kartu reservasi dan riwayat. */
export function presentMessage(row: {
  id: bigint;
  kind: string;
  status: string;
  reason: string | null;
  queuedAt: Date;
  finishedAt: Date | null;
}) {
  return {
    id: row.id,
    kind: row.kind,
    status: row.status,
    reason: row.reason,
    at: row.finishedAt ?? row.queuedAt,
  };
}

/**
 * Memasukkan pesan reservasi ke antrean, di transaksi yang sama dengan perubahan statusnya. Tidak
 * membuat apa-apa bila gateway tidak dipakai, jenisnya dimatikan, atau jadwalnya sudah lewat.
 */
export async function queueAppointmentMessage(
  tx: Tx,
  kind: Exclude<WhatsappKind, "TEST">,
  appointment: MessageAppointment & { id: bigint; phoneNumber: string },
  body: string,
  now = new Date(),
) {
  const config = whatsappConfig();
  if (!config) return;
  if (!kindEnabled(await whatsappSettings(tx), kind)) return;
  const visit: Visit = { date: appointment.date, time: appointment.time };
  if (staleReason({ kind, ...visit }, appointment, localNow(now))) return;
  const blocked = blockedReason(appointment.phoneNumber, config);
  const at = wallTime(now);
  // createMany + skipDuplicates: pengingat untuk jadwal yang sama tidak pernah dobel.
  await tx.whatsappMessage.createMany({
    data: {
      appointmentId: appointment.id,
      kind,
      phoneNumber: appointment.phoneNumber,
      body,
      visitDate: dateValue(visit.date),
      visitTime: visit.time,
      status: blocked ? "SKIPPED" : "PENDING",
      reason: blocked,
      createdAt: at,
      queuedAt: at,
      finishedAt: blocked ? at : null,
    },
    skipDuplicates: true,
  });
}

function requireConfig() {
  const config = whatsappConfig();
  if (!config) throw new DomainError("WhatsApp otomatis belum diaktifkan di server.", 503);
  return config;
}

/** Galat gateway → pesan untuk admin; rinciannya hanya di log. */
async function gateway<T>(work: () => Promise<T>) {
  try {
    return await work();
  } catch (error) {
    if (error instanceof DomainError) throw error;
    console.error(
      `whatsapp: ${error instanceof GatewayError ? error.message : "jawaban gateway tidak dikenal"}`,
    );
    throw new DomainError("Gateway WhatsApp sedang tidak bisa dihubungi. Coba lagi nanti.", 502);
  }
}

/** Status sambungan, pengaturan, dan jumlah pesan hari ini. `enabled: false` = fitur tidak dipakai. */
export async function whatsappOverview(actor: Actor) {
  allow(actor, operations);
  const config = whatsappConfig();
  if (!config) return { enabled: false as const };
  const start = dateValue(localNow().day);
  const [status, settings, pending, finished] = await Promise.all([
    gatewayStatus(),
    whatsappSettings(),
    db.whatsappMessage.count({ where: { status: { in: ["PENDING", "SENDING"] } } }),
    db.whatsappMessage.groupBy({
      by: ["status"],
      where: { finishedAt: { gte: start } },
      _count: true,
    }),
  ]);
  const today = (status: string) => finished.find((row) => row.status === status)?._count ?? 0;
  return {
    enabled: true as const,
    mode: config.mode,
    testNumberCount: config.testNumbers.length,
    state: status.state,
    phone: status.phone,
    name: status.name,
    // Waktu lokal WIB, seperti timestamp lain di API ini.
    restriction: status.restriction && {
      until: status.restriction.until && wallTime(status.restriction.until),
    },
    settings,
    counts: { pending, sentToday: today("SENT"), failedToday: today("FAILED") },
  };
}

async function audit(actor: Actor, action: string, tx: Tx | typeof db = db) {
  await tx.posAudit.create({ data: { adminId: actor.id, action, entityId: 1n } });
}

export async function connectWhatsapp(actor: Actor) {
  allow(actor, operations);
  requireConfig();
  await gateway(connectGateway);
  await audit(actor, "WHATSAPP_CONNECT");
  return whatsappOverview(actor);
}

export async function disconnectWhatsapp(actor: Actor) {
  allow(actor, operations);
  requireConfig();
  await gateway(disconnectGateway);
  await audit(actor, "WHATSAPP_DISCONNECT");
  return whatsappOverview(actor);
}

export async function whatsappQr(actor: Actor) {
  allow(actor, operations);
  requireConfig();
  return { image: await gateway(gatewayQr) };
}

export async function updateWhatsappSettings(
  actor: Actor,
  data: z.infer<typeof whatsappSettingsSchema>,
) {
  allow(actor, operations);
  requireConfig();
  await db.$transaction(async (tx) => {
    await tx.whatsappSetting.update({ where: { id: 1 }, data: { ...data, updatedAt: wallTime() } });
    await audit(actor, "WHATSAPP_SETTINGS", tx);
  });
  return whatsappOverview(actor);
}

export async function queueTestMessage(actor: Actor, data: z.infer<typeof whatsappTestSchema>) {
  allow(actor, operations);
  const blocked = blockedReason(data.phoneNumber, requireConfig());
  if (blocked)
    throw new DomainError(
      "Aplikasi masih mode uji dan nomor ini belum terdaftar sebagai nomor uji.",
      422,
    );
  const at = wallTime();
  const row = await db.whatsappMessage.create({
    data: {
      kind: "TEST",
      phoneNumber: data.phoneNumber,
      body: TEST_TEXT,
      createdAt: at,
      queuedAt: at,
    },
  });
  return presentMessage(row);
}

const historyInclude = {
  appointment: { select: { id: true, customerName: true } },
} satisfies Prisma.WhatsappMessageInclude;

export async function listWhatsappMessages(
  actor: Actor,
  { status, page, limit }: z.infer<typeof whatsappHistorySchema>,
) {
  allow(actor, operations);
  const where: Prisma.WhatsappMessageWhereInput = status
    ? { status: status === "PENDING" ? { in: ["PENDING", "SENDING"] } : status }
    : {};
  const [rows, total] = await Promise.all([
    db.whatsappMessage.findMany({
      where,
      include: historyInclude,
      orderBy: { id: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    db.whatsappMessage.count({ where }),
  ]);
  return {
    data: rows.map((row) => ({
      ...presentMessage(row),
      phoneNumber: row.phoneNumber,
      body: row.body,
      customerName: row.appointment?.customerName ?? null,
      visitDate: row.visitDate?.toISOString().slice(0, 10) ?? null,
      visitTime: row.visitTime,
    })),
    total,
    page,
    limit,
  };
}

/** Pesan lama dicocokkan dulu dengan reservasinya; `null` = masih boleh dikirim. */
export async function messageProblem(
  message: {
    kind: string;
    phoneNumber: string;
    visitDate: Date | null;
    visitTime: string | null;
    appointment: { status: string; visitDate: Date; visitTime: string } | null;
  },
  now = new Date(),
  tx: Tx | typeof db = db,
) {
  const config = whatsappConfig();
  const kind = message.kind as WhatsappKind;
  const blocked = config && blockedReason(message.phoneNumber, config);
  if (blocked) return blocked;
  if (!kindEnabled(await whatsappSettings(tx), kind)) return "Jenis pesan ini sedang dimatikan.";
  const { appointment, visitDate, visitTime } = message;
  if (!appointment || !visitDate || !visitTime) return null;
  return staleReason(
    { kind, date: visitDate.toISOString().slice(0, 10), time: visitTime },
    {
      status: appointment.status as MessageAppointment["status"],
      date: appointment.visitDate.toISOString().slice(0, 10),
      time: appointment.visitTime,
    },
    localNow(now),
  );
}

/** Kirim Ulang: hanya yang gagal atau dilewati, dan hanya bila isinya masih sesuai reservasi. */
export async function retryWhatsappMessage(actor: Actor, id: bigint) {
  allow(actor, operations);
  requireConfig();
  const row = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM whatsapp_message WHERE id = ${id} FOR UPDATE`;
    const message = await tx.whatsappMessage.findUniqueOrThrow({
      where: { id },
      include: {
        appointment: { select: { status: true, visitDate: true, visitTime: true } },
      },
    });
    if (!["FAILED", "SKIPPED"].includes(message.status))
      throw new DomainError("Pesan ini sudah terkirim atau masih di antrean.", 409);
    const problem = await messageProblem(message, new Date(), tx);
    if (problem) throw new DomainError(`Tidak bisa dikirim ulang. ${problem}`, 409);
    return tx.whatsappMessage.update({
      where: { id },
      data: { status: "PENDING", reason: null, queuedAt: wallTime(), finishedAt: null },
    });
  });
  return presentMessage(row);
}
