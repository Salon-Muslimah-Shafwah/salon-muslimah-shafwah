import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildDay,
  dayState,
  slotHour,
  slotsFor,
  slotState,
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
  const base = { passed: false, closed: false, used: 0, capacity: 3 };
  assert.equal(slotState(base), "OPEN");
  assert.equal(slotState({ ...base, used: 2 }), "LAST");
  assert.equal(slotState({ ...base, used: 3 }), "FULL");
  assert.equal(slotState({ ...base, used: 5 }), "FULL", "kuota diturunkan setelah ada booking");
  assert.equal(slotState({ ...base, used: 3, closed: true }), "CLOSED");
  assert.equal(slotState({ ...base, closed: true, passed: true }), "PASSED");
  assert.equal(slotState({ ...base, capacity: 1 }), "OPEN", "kuota 1 tidak selalu 'sisa 1'");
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
