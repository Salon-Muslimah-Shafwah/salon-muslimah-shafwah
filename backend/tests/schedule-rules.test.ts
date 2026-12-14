import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildDay,
  dayState,
  PUBLIC_LEAD_MINUTES,
  slotHour,
  slotsFor,
  slotState,
  tooSoon,
  type Booking,
} from "../src/lib/schedule-rules.js";
import {
  appointmentClosureSchema,
  appointmentScheduleSchema,
  appointmentSettingsSchema,
} from "../src/lib/validation.js";

// 2026-12-17 Kamis, 2026-12-18 Jumat.
const THURSDAY = "2026-12-17";
const FRIDAY = "2026-12-18";
const day = (patch: Partial<Parameters<typeof buildDay>[1]> = {}, date = THURSDAY) =>
  buildDay(date, {
    bookings: [],
    closures: [],
    capacity: 3,
    today: "2026-12-13",
    now: "12:00",
    leadMinutes: 0,
    ...patch,
  });
const book = (time: string, count: number, staffId: bigint | null = null): Booking[] =>
  Array.from({ length: count }, () => ({ date: THURSDAY, time, staffId }));
const stateAt = (result: ReturnType<typeof day>, time: string) =>
  result.slots.find((slot) => slot.time === time)?.state;

test("jam booking 09.00–17.00, Jumat mulai 10.00", () => {
  assert.deepEqual([slotsFor(THURSDAY)[0], slotsFor(THURSDAY).at(-1)], ["09:00", "17:00"]);
  assert.deepEqual([slotsFor(FRIDAY)[0], slotsFor(FRIDAY).at(-1)], ["10:00", "17:00"]);
  assert.equal(slotsFor(THURSDAY).length, 9);
  assert.equal(slotHour("10:45"), "10:00");
});

test("status jam: lewat, tutup, penuh, sisa satu, kosong", () => {
  const base = { passed: false, soon: false, closed: false, used: 0, capacity: 3 };
  assert.equal(slotState(base), "OPEN");
  assert.equal(slotState({ ...base, used: 2 }), "LAST");
  assert.equal(slotState({ ...base, used: 3 }), "FULL");
  assert.equal(slotState({ ...base, used: 5 }), "FULL", "kuota diturunkan setelah ada booking");
  assert.equal(slotState({ ...base, used: 3, closed: true }), "CLOSED");
  assert.equal(slotState({ ...base, closed: true, passed: true }), "PASSED");
  assert.equal(slotState({ ...base, capacity: 1 }), "OPEN", "kuota 1 tidak selalu 'sisa 1'");
  assert.equal(slotState({ ...base, used: 3, closed: true, soon: true }), "SOON");
  assert.equal(slotState({ ...base, soon: true, passed: true }), "PASSED");
});

test("booking menit lain memakai kuota jam yang sama", () => {
  const result = day({ bookings: [...book("10:00", 1), ...book("10:15", 1), ...book("10:45", 1)] });
  assert.equal(stateAt(result, "10:00"), "FULL");
  assert.equal(stateAt(result, "11:00"), "OPEN");
});

test("stylist yang sudah ada janji hanya sibuk di jam itu", () => {
  const result = day({ bookings: [...book("10:30", 2, 7n), ...book("13:00", 1)] });
  assert.deepEqual(result.slots.find((slot) => slot.time === "10:00")?.busyStaff, [7n]);
  assert.deepEqual(result.slots.find((slot) => slot.time === "13:00")?.busyStaff, []);
});

test("hari ini: jam yang lewat tertutup, sisanya dihitung", () => {
  const result = day({ today: THURSDAY, now: "12:00" });
  assert.equal(stateAt(result, "12:00"), "PASSED");
  assert.equal(stateAt(result, "13:00"), "OPEN");
  assert.equal(result.state, "OPEN");
  assert.equal(day({ today: THURSDAY, now: "18:00" }).state, "PASSED");
});

test("formulir publik: paling lambat 1 jam sebelum jamnya", () => {
  assert.equal(PUBLIC_LEAD_MINUTES, 60);
  const at = (now: string) =>
    ["10:00", "11:00", "12:00"].map((time) =>
      stateAt(day({ today: THURSDAY, now, leadMinutes: PUBLIC_LEAD_MINUTES }), time),
    );
  assert.deepEqual(at("10:00"), ["PASSED", "OPEN", "OPEN"], "pas 1 jam masih boleh");
  assert.deepEqual(at("10:01"), ["PASSED", "SOON", "OPEN"]);
  assert.deepEqual(at("10:23"), ["PASSED", "SOON", "OPEN"]);
  assert.deepEqual(at("10:59"), ["PASSED", "SOON", "OPEN"]);
  assert.deepEqual(at("11:01"), ["PASSED", "PASSED", "SOON"]);
  assert.equal(tooSoon("09:00", "08:15", 60), true, "sebelum salon buka juga berlaku");
  assert.equal(tooSoon("10:00", "08:59", 60), false);
  assert.equal(tooSoon("11:00", "10:59", 0), false, "kasir tanpa batas");
});

test("sisa jam hari ini terlalu dekat: hari ini habis, besok tidak terpengaruh", () => {
  const late = { today: THURSDAY, now: "16:01", leadMinutes: PUBLIC_LEAD_MINUTES };
  const today = day(late);
  assert.equal(stateAt(today, "17:00"), "SOON");
  assert.equal(today.state, "PASSED");
  assert.equal(day({ ...late, leadMinutes: 0 }).state, "OPEN", "jadwal kasir tetap terbuka");
  // Malam hari, jam pertama besok masih lebih dari 1 jam lagi.
  const tomorrow = day({ ...late, now: "23:50" }, FRIDAY);
  assert.deepEqual([tomorrow.state, stateAt(tomorrow, "10:00")], ["OPEN", "OPEN"]);
});

test("status tanggal: tutup, penuh, hampir penuh", () => {
  assert.equal(day({ closures: [{ date: THURSDAY, time: null }] }).state, "CLOSED");
  const oneHour = day({ closures: [{ date: THURSDAY, time: "10:00" }] });
  assert.equal(oneHour.state, "OPEN");
  assert.equal(stateAt(oneHour, "10:00"), "CLOSED");
  const full = slotsFor(THURSDAY).flatMap((time) => book(time, 3));
  assert.equal(day({ bookings: full }).state, "FULL");
  // 27 tempat: sisa 6 (22%) hampir penuh, sisa 7 (26%) masih kosong.
  assert.equal(day({ bookings: full.slice(0, 21) }).state, "ALMOST");
  assert.equal(day({ bookings: full.slice(0, 20) }).state, "OPEN");
  assert.equal(
    dayState(
      [
        { state: "CLOSED", used: 0 },
        { state: "FULL", used: 3 },
      ],
      3,
    ),
    "FULL",
  );
});

test("booking dan penutupan tanggal lain tidak ikut", () => {
  const result = day(
    { bookings: book("10:00", 3), closures: [{ date: THURSDAY, time: null }] },
    FRIDAY,
  );
  assert.equal(result.state, "OPEN");
});

test("validasi ubah jadwal, kuota, dan penutupan", () => {
  const schedule = { date: THURSDAY, time: "10:15", staffId: null };
  assert.equal(appointmentScheduleSchema.safeParse(schedule).success, true);
  assert.equal(appointmentScheduleSchema.safeParse({ ...schedule, time: "10:10" }).success, false);
  assert.equal(
    appointmentScheduleSchema.safeParse({ date: THURSDAY, time: "10:15" }).success,
    false,
  );
  for (const slotCapacity of [0, 21, 2.5, "3"])
    assert.equal(appointmentSettingsSchema.safeParse({ slotCapacity }).success, false);
  assert.equal(appointmentSettingsSchema.safeParse({ slotCapacity: 3 }).success, true);
  const closure = { date: THURSDAY, time: null, reason: "Libur" };
  assert.equal(appointmentClosureSchema.safeParse(closure).success, true);
  assert.equal(appointmentClosureSchema.safeParse({ ...closure, time: "10:30" }).success, false);
  assert.equal(appointmentClosureSchema.safeParse({ date: THURSDAY }).success, false);
});
