import { Prisma } from "@prisma/client";
import type { z } from "zod";
import { db } from "../db.js";
import {
  addDays,
  allow,
  APPOINTMENT_ACTIVE_LIMIT,
  APPOINTMENT_MAX_DAYS,
  APPOINTMENT_SLOTS,
  dateValue,
  DomainError,
  operations,
  treatmentPrices,
  wallTime,
  type Actor,
} from "../lib/rules.js";
import type {
  appointmentDaySchema,
  appointmentScheduleSchema,
  appointmentStatusSchema,
  publicAppointmentSchema,
  staffAppointmentSchema,
} from "../lib/validation.js";
import { PUBLIC_LEAD_MINUTES, tooSoon } from "../lib/schedule-rules.js";
import { rescheduleText, statusText, type MessageAppointment } from "../lib/whatsapp-messages.js";
import { assertSlotFree, clock, dayHours, lockDay, STAFF_MAX_DAYS, today } from "./schedule.js";
import { presentMessage, queueAppointmentMessage } from "./whatsapp.js";

type Tx = Prisma.TransactionClient;
type PublicInput = z.infer<typeof publicAppointmentSchema>;
type StaffInput = z.infer<typeof staffAppointmentSchema>;
type Status = "NEW" | "CONFIRMED" | "DONE" | "CANCELLED";

/** Reservasi yang masih menunggu dilayani. */
const OPEN: Status[] = ["NEW", "CONFIRMED"];

export const appointmentInclude = {
  items: {
    include: {
      treatment: { select: { title: true, priceType: true, prices: true, active: true } },
      package: { select: { title: true, price: true, active: true } },
    },
    orderBy: { id: "asc" },
  },
  staff: { select: { id: true, name: true } },
  customer: { select: { id: true, name: true } },
  transaction: { select: { id: true, date: true, actualPrice: true } },
  messages: { orderBy: { id: "desc" }, take: 1 },
} satisfies Prisma.AppointmentInclude;
const include = appointmentInclude;
type Row = Prisma.AppointmentGetPayload<{ include: typeof include }>;

export function appointmentCode(id: bigint) {
  return `RSV-${id.toString().padStart(4, "0")}`;
}

function prices(value: string | null) {
  try {
    return treatmentPrices(value);
  } catch {
    return null;
  }
}

/** Bagian reservasi yang disebut di pesan WhatsApp. */
export function messageAppointment(row: Row): MessageAppointment & {
  id: bigint;
  phoneNumber: string;
} {
  return {
    id: row.id,
    code: appointmentCode(row.id),
    customerName: row.customerName,
    phoneNumber: row.phoneNumber,
    date: row.visitDate.toISOString().slice(0, 10),
    time: row.visitTime,
    status: row.status as Status,
    services: row.items.map((item) => item.treatment?.title ?? item.package!.title),
    staffName: row.staff?.name ?? null,
    cancelReason: row.cancelReason,
  };
}

function currentText(row: Row) {
  // "Ditolak" dan "dibatalkan" berstatus sama; pesan yang sudah dibuat tahu bedanya.
  const last = row.messages[0];
  if (row.status === "CANCELLED" && last?.kind === "CANCELLED") return last.body;
  return statusText(messageAppointment(row));
}

/** `whatsappText` = teks untuk tombol WhatsApp manual, sama dengan yang dikirim otomatis. */
function present(row: Row, whatsappText = currentText(row)) {
  return {
    id: row.id,
    code: appointmentCode(row.id),
    customerName: row.customerName,
    phoneNumber: row.phoneNumber,
    customerId: row.customerId,
    customer: row.customer,
    date: row.visitDate.toISOString().slice(0, 10),
    time: row.visitTime,
    staffId: row.staffId,
    staff: row.staff,
    notes: row.notes,
    source: row.source,
    status: row.status as Status,
    cancelReason: row.cancelReason,
    transactionId: row.transactionId,
    transaction: row.transaction,
    createdAt: row.createdAt,
    whatsappText,
    whatsapp: row.messages[0] ? presentMessage(row.messages[0]) : null,
    items: row.items.map((item) =>
      item.treatment
        ? {
            treatmentType: "SINGLE" as const,
            refId: item.treatmentId!,
            title: item.treatment.title,
            priceType: item.treatment.priceType,
            prices: prices(item.treatment.prices),
            active: item.treatment.active,
          }
        : {
            treatmentType: "PACKAGE" as const,
            refId: item.treatmentPackageId!,
            title: item.package!.title,
            priceType: "Fixed",
            prices: [item.package!.price],
            active: item.package!.active,
          },
    ),
  };
}

/** Data untuk formulir publik: menu, paket dan stylist aktif tanpa tarif komisi atau kontak. */
export async function publicAppointmentOptions() {
  const [categories, treatments, packages, staff] = await Promise.all([
    db.treatmentCategory.findMany({
      where: { treatments: { some: { active: true } } },
      select: { id: true, title: true },
      orderBy: { id: "asc" },
    }),
    db.treatment.findMany({
      where: { active: true },
      select: { id: true, title: true, categoryId: true, priceType: true, prices: true },
      orderBy: { title: "asc" },
    }),
    db.treatmentPackage.findMany({
      where: { active: true },
      select: {
        id: true,
        title: true,
        price: true,
        items: { select: { treatment: { select: { title: true } } } },
      },
      orderBy: { title: "asc" },
    }),
    db.staff.findMany({
      where: { active: true },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);
  const day = today();
  return {
    categories,
    treatments: treatments.map((t) => ({ ...t, prices: prices(t.prices) })),
    packages: packages.map(({ items, ...pack }) => ({
      ...pack,
      contents: items.map((item) => item.treatment.title),
    })),
    staff,
    slots: APPOINTMENT_SLOTS,
    today: day,
    now: clock(),
    lastDate: addDays(day, APPOINTMENT_MAX_DAYS),
  };
}

/** Layanan dan stylist harus masih aktif saat reservasi dibuat. */
async function checkChoices(tx: Tx, data: PublicInput | StaffInput) {
  const treatmentIds = data.items.flatMap((i) =>
    "treatmentId" in i ? [BigInt(i.treatmentId)] : [],
  );
  const packageIds = data.items.flatMap((i) =>
    "treatmentPackageId" in i ? [BigInt(i.treatmentPackageId)] : [],
  );
  const [treatments, packages] = await Promise.all([
    tx.treatment.count({ where: { id: { in: treatmentIds }, active: true } }),
    tx.treatmentPackage.count({ where: { id: { in: packageIds }, active: true } }),
  ]);
  if (treatments !== treatmentIds.length || packages !== packageIds.length)
    throw new DomainError(
      "Ada layanan yang sudah tidak tersedia. Muat ulang lalu pilih lagi.",
      422,
    );
  if (data.staffId) {
    const stylist = await tx.staff.count({ where: { id: BigInt(data.staffId), active: true } });
    if (!stylist)
      throw new DomainError("Stylist tidak tersedia. Pilih stylist lain atau Bebas.", 422);
  }
}

/** Tautkan ke member bila tepat satu pelanggan memakai nomor yang sama (format apa pun). */
async function matchCustomer(tx: Tx, phone: string) {
  const rows = await tx.$queryRaw<{ id: bigint }[]>`
    SELECT id FROM (
      SELECT id, regexp_replace(phone_number, '[^0-9]', '', 'g') AS digits FROM customer
    ) c
    WHERE (CASE
      WHEN digits LIKE '62%' THEN '0' || substr(digits, 3)
      WHEN digits LIKE '8%' THEN '0' || digits
      ELSE digits
    END) = ${phone}
    ORDER BY id
    LIMIT 2`;
  return rows.length === 1 ? rows[0].id : null;
}

function itemRows(data: PublicInput | StaffInput) {
  return data.items.map((item) =>
    "treatmentId" in item
      ? { treatmentId: BigInt(item.treatmentId) }
      : { treatmentPackageId: BigInt(item.treatmentPackageId) },
  );
}

async function insert(tx: Tx, data: PublicInput | StaffInput, status: Status) {
  const now = wallTime();
  const chosen = "customerId" in data && data.customerId ? BigInt(data.customerId) : null;
  return tx.appointment.create({
    data: {
      customerName: data.customerName,
      phoneNumber: data.phoneNumber,
      customerId: chosen ?? (await matchCustomer(tx, data.phoneNumber)),
      visitDate: dateValue(data.date),
      visitTime: data.time,
      staffId: data.staffId ? BigInt(data.staffId) : null,
      notes: data.notes || null,
      source: data.source,
      status,
      createdAt: now,
      updatedAt: now,
      items: { create: itemRows(data) },
    },
    include,
  });
}

/**
 * Formulir publik/chatbot (tanpa login). Status NEW sampai kasir mengonfirmasi via WhatsApp.
 * Rate limit per IP dipasang di route; di sini batas per nomor dan reservasi ganda.
 */
export async function createPublicAppointment(data: PublicInput) {
  const day = today();
  const last = addDays(day, APPOINTMENT_MAX_DAYS);
  if (data.date < day || data.date > last)
    throw new DomainError(
      `Pilih tanggal antara hari ini dan ${APPOINTMENT_MAX_DAYS} hari ke depan.`,
      422,
    );
  // 409 supaya formulir memuat ulang jadwalnya: jam ini bisa masih terbuka saat halaman dibuka.
  const now = clock();
  if (data.date === day && data.time <= now)
    throw new DomainError("Jam itu sudah lewat. Pilih jam lain.", 409);
  if (data.date === day && tooSoon(data.time, now, PUBLIC_LEAD_MINUTES))
    throw new DomainError(
      "Reservasi online paling lambat 1 jam sebelumnya. Pilih jam lain, atau datang langsung ke salon.",
      409,
    );
  const row = await db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`appointment:${data.phoneNumber}`}, 0))`;
    await checkChoices(tx, data);
    const open = await tx.appointment.findMany({
      where: {
        phoneNumber: data.phoneNumber,
        status: { in: OPEN },
        visitDate: { gte: dateValue(day) },
      },
      select: { visitDate: true, visitTime: true },
    });
    if (
      open.some(
        (v) => v.visitDate.toISOString().slice(0, 10) === data.date && v.visitTime === data.time,
      )
    )
      throw new DomainError(
        "Reservasi untuk tanggal dan jam ini sudah terkirim. Admin akan menghubungi via WhatsApp.",
        409,
      );
    if (open.length >= APPOINTMENT_ACTIVE_LIMIT)
      throw new DomainError(
        `Nomor ini sudah punya ${APPOINTMENT_ACTIVE_LIMIT} reservasi aktif. Hubungi admin via WhatsApp untuk mengubah jadwal.`,
        409,
      );
    await lockDay(tx, data.date);
    await assertSlotFree(tx, data);
    return insert(tx, data, "NEW");
  });
  // Pelanggan hanya menerima ringkasan; status member dan id internal tidak dikirim balik.
  const view = present(row);
  return {
    code: view.code,
    customerName: view.customerName,
    date: view.date,
    time: view.time,
    status: view.status,
    staff: view.staff?.name ?? null,
    items: view.items.map((item) => item.title),
  };
}

function assertStaffDate(date: string) {
  const day = today();
  if (date < day || date > addDays(day, STAFF_MAX_DAYS))
    throw new DomainError(
      `Pilih tanggal antara hari ini dan ${STAFF_MAX_DAYS} hari ke depan.`,
      422,
    );
}

/**
 * Dicatat kasir dari WhatsApp/Google Maps/telepon: jadwal sudah disepakati, jadi langsung CONFIRMED.
 * `customerId` = member yang dipilih kasir; tanpa itu ditautkan lewat nomor yang sama.
 * Jam penuh atau tutup tetap boleh: kasir yang tahu keadaan salon, dan layar memberi peringatan.
 */
export async function createStaffAppointment(actor: Actor, data: StaffInput) {
  allow(actor, operations);
  assertStaffDate(data.date);
  const row = await db.$transaction(async (tx) => {
    await checkChoices(tx, data);
    if (
      data.customerId &&
      !(await tx.customer.findUnique({
        where: { id: BigInt(data.customerId) },
        select: { id: true },
      }))
    )
      throw new DomainError("Member tidak ditemukan.", 422);
    await lockDay(tx, data.date);
    return insert(tx, data, "CONFIRMED");
  });
  return present(row);
}

/** Satu tanggal (default hari ini): daftar, isi per jam, hitungan status, per stylist, yang baru. */
export async function listAppointments(
  actor: Actor,
  filters: z.infer<typeof appointmentDaySchema>,
) {
  allow(actor, operations);
  const day = filters.date ?? today();
  const [rows, pending, schedule] = await Promise.all([
    db.appointment.findMany({
      where: { visitDate: dateValue(day) },
      include,
      orderBy: [{ visitTime: "asc" }, { id: "asc" }],
    }),
    db.appointment.findMany({
      where: { status: "NEW", visitDate: { gte: dateValue(today()) } },
      select: { visitDate: true },
      orderBy: [{ visitDate: "asc" }, { visitTime: "asc" }],
    }),
    dayHours(day),
  ]);
  const counts: Record<Status, number> = { NEW: 0, CONFIRMED: 0, DONE: 0, CANCELLED: 0 };
  const staff = new Map<string, { staffId: bigint | null; name: string; count: number }>();
  for (const row of rows) {
    counts[row.status as Status]++;
    if (row.status === "CANCELLED") continue;
    const key = row.staffId?.toString() ?? "bebas";
    const entry = staff.get(key) ?? {
      staffId: row.staffId,
      name: row.staff?.name ?? "Bebas",
      count: 0,
    };
    entry.count++;
    staff.set(key, entry);
  }
  return {
    date: day,
    ...schedule,
    appointments: rows.map((row) => present(row)),
    counts,
    perStaff: [...staff.values()].sort(
      (a, b) =>
        Number(a.staffId === null) - Number(b.staffId === null) || a.name.localeCompare(b.name),
    ),
    pendingNew: {
      total: pending.length,
      nextDate: pending[0]?.visitDate.toISOString().slice(0, 10) ?? null,
    },
  };
}

export async function getAppointment(actor: Actor, id: bigint) {
  allow(actor, operations);
  return present(await db.appointment.findUniqueOrThrow({ where: { id }, include }));
}

/**
 * NEW → CONFIRMED, NEW/CONFIRMED → CANCELLED (beralasan). Mengulang status yang sama aman dan tidak
 * mengirim pesan lagi. `notify` false = pelanggan tidak dikabari otomatis.
 */
export async function setAppointmentStatus(
  actor: Actor,
  id: bigint,
  data: z.infer<typeof appointmentStatusSchema>,
) {
  allow(actor, operations);
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM appointment WHERE id = ${id} FOR UPDATE`;
    const current = await tx.appointment.findUniqueOrThrow({ where: { id }, include });
    if (current.status === data.status) return present(current);
    if (current.status === "DONE")
      throw new DomainError("Reservasi sudah selesai dan tertaut ke transaksi.", 409);
    if (current.status === "CANCELLED")
      throw new DomainError("Reservasi sudah dibatalkan. Catat reservasi baru bila perlu.", 409);
    const saved = await tx.appointment.update({
      where: { id },
      data: {
        status: data.status,
        cancelReason: data.status === "CANCELLED" ? data.reason : null,
        updatedAt: wallTime(),
      },
      include,
    });
    const text = statusText(messageAppointment(saved), current.status === "NEW");
    return notified(tx, data.status, saved, text, data.notify);
  });
}

/** Antrekan pesan bila diminta, lalu baca ulang supaya status pesannya ikut di respons. */
async function notified(
  tx: Tx,
  kind: "CONFIRMED" | "CANCELLED" | "RESCHEDULED",
  row: Row,
  text: string,
  notify: boolean,
) {
  if (!notify) return present(row, text);
  await queueAppointmentMessage(tx, kind, messageAppointment(row), text);
  return present(await tx.appointment.findUniqueOrThrow({ where: { id: row.id }, include }), text);
}

/** Ubah Jadwal tanpa membatalkan: status dan layanan tetap, hanya untuk yang belum dilayani. */
export async function rescheduleAppointment(
  actor: Actor,
  id: bigint,
  data: z.infer<typeof appointmentScheduleSchema>,
) {
  allow(actor, operations);
  const staffId = data.staffId ? BigInt(data.staffId) : null;
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM appointment WHERE id = ${id} FOR UPDATE`;
    const current = await tx.appointment.findUniqueOrThrow({ where: { id }, include });
    if (!OPEN.includes(current.status as Status))
      throw new DomainError(
        "Reservasi sudah selesai atau dibatalkan, jadwalnya tidak bisa diubah.",
        409,
      );
    const moved =
      current.visitDate.toISOString().slice(0, 10) !== data.date || current.visitTime !== data.time;
    if (!moved && current.staffId === staffId) return present(current);
    if (moved) assertStaffDate(data.date);
    if (
      staffId !== null &&
      staffId !== current.staffId &&
      !(await tx.staff.count({ where: { id: staffId, active: true } }))
    )
      throw new DomainError("Stylist tidak tersedia. Pilih stylist lain atau Bebas.", 422);
    await lockDay(tx, data.date);
    await tx.posAudit.create({
      data: { adminId: actor.id, action: "APPOINTMENT_RESCHEDULE", entityId: id },
    });
    const saved = await tx.appointment.update({
      where: { id },
      data: {
        visitDate: dateValue(data.date),
        visitTime: data.time,
        staffId,
        updatedAt: wallTime(),
      },
      include,
    });
    const text = rescheduleText(messageAppointment(current), messageAppointment(saved));
    return notified(tx, "RESCHEDULED", saved, text, data.notify);
  });
}

/** Dipanggil di dalam transaksi penjualan: kunci, cek masih terbuka, lalu tandai DONE. */
export async function lockOpenAppointment(tx: Tx, id: bigint) {
  await tx.$queryRaw`SELECT id FROM appointment WHERE id = ${id} FOR UPDATE`;
  const row = await tx.appointment.findUnique({ where: { id }, select: { status: true } });
  if (!row) throw new DomainError("Reservasi tidak ditemukan.", 404);
  if (!OPEN.includes(row.status as Status))
    throw new DomainError(
      "Reservasi sudah selesai atau dibatalkan. Muat ulang daftar reservasi.",
      409,
    );
}
