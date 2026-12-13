import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Schedule } from "@/features/reservasi/schedule";
import type { AppointmentOptions, ScheduleDay, ScheduleSlot } from "@/types/api";
import { bookingHours, closedDays, nextFreeDay, priceGroups } from "./beranda";

const slot = (time: string, state: ScheduleSlot["state"] = "OPEN"): ScheduleSlot => ({
  time,
  state,
  busyStaff: [],
});

/** Senin 14 Des 2026 sampai Minggu 20 Des; Jumat mulai 10.00. */
function week(overrides: Record<string, Partial<ScheduleDay>> = {}): Schedule {
  const days = new Map<string, ScheduleDay>();
  for (let day = 14; day <= 20; day++) {
    const date = `2026-12-${day}`;
    const slots = [slot("09:00"), slot("10:00"), slot("17:00")].slice(day === 18 ? 1 : 0);
    days.set(date, { date, state: "OPEN", slots, ...overrides[date] });
  }
  return { today: "2026-12-14", lastDate: "2026-12-20", capacity: null, days };
}

describe("bookingHours", () => {
  it("menggabung hari berurutan yang jamnya sama dan menandai hari ini", () => {
    assert.deepEqual(bookingHours(week()), [
      { label: "Senin–Kamis", first: "09:00", last: "17:00", today: true },
      { label: "Jumat", first: "10:00", last: "17:00", today: false },
      { label: "Sabtu–Minggu", first: "09:00", last: "17:00", today: false },
    ]);
  });
  it("tidak memakai hari yang sudah lewat", () => {
    const schedule = week();
    const past: ScheduleDay = {
      date: "2026-12-07",
      state: "PASSED",
      slots: [slot("07:00", "PASSED")],
    };
    schedule.days = new Map([[past.date, past], ...schedule.days]);
    assert.equal(bookingHours(schedule)[0].first, "09:00");
  });
});

describe("nextFreeDay", () => {
  const passed: Partial<ScheduleDay> = { state: "PASSED", slots: [slot("09:00", "PASSED")] };
  const full: Partial<ScheduleDay> = { state: "FULL", slots: [slot("09:00", "FULL")] };
  const pick = (schedule: Schedule) => {
    const found = nextFreeDay(schedule);
    return found && [found.title, found.day.date];
  };
  it("memakai hari ini, lalu besok, lalu yang terdekat", () => {
    assert.deepEqual(pick(week()), ["Hari ini masih kosong", "2026-12-14"]);
    assert.deepEqual(pick(week({ "2026-12-14": passed })), ["Besok masih kosong", "2026-12-15"]);
    assert.deepEqual(pick(week({ "2026-12-14": passed, "2026-12-15": full })), [
      "Jadwal kosong terdekat",
      "2026-12-16",
    ]);
  });
  it("null bila semua hari tutup", () => {
    const schedule = week();
    for (const day of schedule.days.values()) day.state = "CLOSED";
    assert.equal(nextFreeDay(schedule), null);
    assert.equal(closedDays(schedule).length, 7);
  });
});

describe("priceGroups", () => {
  const options: Pick<AppointmentOptions, "categories" | "treatments" | "packages"> = {
    categories: [
      { id: "1", title: "Perawatan Rambut" },
      { id: "2", title: "Perawatan Badan" },
      { id: "3", title: "Kosong" },
    ],
    treatments: [
      {
        id: "10",
        title: "Smoothing",
        categoryId: "1",
        priceType: "Range",
        prices: [300000, 600000],
      },
      { id: "11", title: "Ratus", categoryId: "2", priceType: null, prices: null },
      { id: "12", title: "Lulur", categoryId: "2", priceType: "Fixed", prices: [75000] },
    ],
    packages: [{ id: "5", title: "Paket Hair 1", price: 100000, contents: ["Gunting", "Catok"] }],
  };
  it("mengurutkan kategori terbanyak dulu, paket terakhir, dan melewati yang kosong", () => {
    const groups = priceGroups(options);
    assert.deepEqual(
      groups.map((group) => group.title),
      ["Badan", "Rambut", "Paket"],
    );
    assert.equal(groups[0].rows[0].price, "Harga di kasir");
    assert.equal(groups[2].rows[0].key, "p-5");
    assert.equal(groups[2].rows[0].contents, "Gunting, Catok");
  });
});
