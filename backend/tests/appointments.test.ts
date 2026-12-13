import { test } from "node:test";
import assert from "node:assert/strict";
import { addDays, normalizePhone } from "../src/lib/rules.js";
import {
  appointmentStatusSchema,
  publicAppointmentSchema,
  staffAppointmentSchema,
} from "../src/lib/validation.js";
import { appointmentCode } from "../src/services/appointments.js";

const staffBase = {
  customerName: " Zahra Maharani ",
  phoneNumber: "+62 812-3456-7890",
  date: "2026-12-10",
  time: "10:00",
  items: [{ treatmentId: "5" }, { treatmentPackageId: "2" }],
};
const base = { ...staffBase, consent: true };

test("nomor WhatsApp dinormalisasi ke 08…", () => {
  assert.equal(normalizePhone("+62 812-3456-7890"), "081234567890");
  assert.equal(normalizePhone("812 3456 7890"), "081234567890");
  assert.equal(normalizePhone("0812.3456.7890"), "081234567890");
  const parsed = publicAppointmentSchema.parse(base);
  assert.equal(parsed.phoneNumber, "081234567890");
  assert.equal(parsed.customerName, "Zahra Maharani");
  assert.equal(parsed.source, "FORM");
  for (const phoneNumber of ["12345", "0212345678", "08123", "0812345678901234"])
    assert.equal(
      publicAppointmentSchema.safeParse({ ...base, phoneNumber }).success,
      false,
      phoneNumber,
    );
});

test("formulir publik wajib persetujuan, slot resmi dan layanan unik", () => {
  const issue = (patch: Record<string, unknown>) =>
    publicAppointmentSchema.safeParse({ ...base, ...patch }).error?.issues[0]?.message;
  assert.match(issue({ consent: false })!, /Setujui/);
  assert.match(issue({ time: "10:30" })!, /jam yang tersedia/);
  assert.match(issue({ items: [] })!, /minimal 1 layanan/);
  assert.match(issue({ items: [{ treatmentId: "5" }, { treatmentId: "5" }] })!, /berulang/);
  assert.ok(issue({ items: [{ treatmentId: "5", treatmentPackageId: "2" }] }));
  assert.ok(issue({ source: "WHATSAPP" }), "formulir publik tidak boleh mengaku dari WhatsApp");
  assert.equal(
    publicAppointmentSchema.parse({ ...base, source: "CHATBOT", staffId: "3" }).source,
    "CHATBOT",
  );
});

test("kasir mencatat jam kelipatan 15 menit tanpa persetujuan", () => {
  const ok = staffAppointmentSchema.parse({ ...staffBase, time: "10:30", source: "WHATSAPP" });
  assert.equal(ok.time, "10:30");
  for (const time of ["10:10", "06:45", "21:00", "9:00"])
    assert.equal(
      staffAppointmentSchema.safeParse({ ...staffBase, time, source: "PHONE" }).success,
      false,
      time,
    );
  assert.equal(staffAppointmentSchema.safeParse({ ...staffBase, source: "FORM" }).success, false);
});

test("kasir boleh memilih member; formulir publik tidak", () => {
  const staff = { ...staffBase, time: "10:30", source: "WHATSAPP" };
  assert.equal(staffAppointmentSchema.parse({ ...staff, customerId: "42" }).customerId, "42");
  assert.equal(staffAppointmentSchema.parse({ ...staff, customerId: null }).customerId, null);
  assert.equal(staffAppointmentSchema.parse(staff).customerId, undefined);
  for (const customerId of ["0", "abc", 42])
    assert.equal(
      staffAppointmentSchema.safeParse({ ...staff, customerId }).success,
      false,
      String(customerId),
    );
  assert.equal(
    publicAppointmentSchema.safeParse({ ...base, source: "FORM", customerId: "42" }).success,
    false,
  );
});

test("pembatalan wajib beralasan", () => {
  assert.deepEqual(appointmentStatusSchema.parse({ status: "CONFIRMED" }), {
    status: "CONFIRMED",
    notify: true,
  });
  assert.equal(appointmentStatusSchema.safeParse({ status: "CANCELLED" }).success, false);
  assert.equal(
    appointmentStatusSchema.safeParse({ status: "CANCELLED", reason: "  " }).success,
    false,
  );
  assert.equal(appointmentStatusSchema.safeParse({ status: "DONE" }).success, false);
});

test("kode RSV dan tanggal kalender", () => {
  assert.equal(appointmentCode(12n), "RSV-0012");
  assert.equal(appointmentCode(12345n), "RSV-12345");
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addDays("2026-12-03", 30), "2027-01-02");
});
