import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ScheduleDay, ScheduleSlot } from "@/types/api";
import {
  dayBookable,
  findSlot,
  firstBookableDay,
  leadNotice,
  linkedSlot,
  mergeMonths,
  monthsBetween,
  nearestDays,
  scheduleNotices,
  slotBookable,
} from "./schedule";

const slot = (time: string, patch: Partial<ScheduleSlot> = {}): ScheduleSlot => ({
  time,
  state: "OPEN",
  busyStaff: [],
  used: 0,
  ...patch,
});
const day = (date: string, patch: Partial<ScheduleDay> = {}): ScheduleDay => ({
  date,
  state: "OPEN",
  slots: [slot("09:00"), slot("10:00"), slot("11:00")],
  ...patch,
});
const schedule = (...days: ScheduleDay[]) =>
  mergeMonths([
    {
      month: "2026-12",
      today: "2026-12-13",
      now: "12:00",
      lastDate: "2027-01-12",
      capacity: 3,
      days,
    },
  ]);
const DATE = "2026-12-17";

describe("jadwal", () => {
  it("memuat semua bulan sampai tanggal terakhir", () => {
    assert.deepEqual(monthsBetween("2026-12-13", "2027-01-12"), ["2026-12", "2027-01"]);
    assert.deepEqual(monthsBetween("2027-01-31", "2027-03-02"), ["2027-01", "2027-02", "2027-03"]);
    assert.deepEqual(monthsBetween("2026-12-01", "2026-12-31"), ["2026-12"]);
  });

  it("melewati hari yang penuh, tutup, atau lewat", () => {
    const data = schedule(
      day("2026-12-13", { state: "PASSED" }),
      day("2026-12-14", { state: "FULL" }),
      day("2026-12-15", { state: "CLOSED" }),
      day("2026-12-16", { state: "ALMOST" }),
    );
    assert.equal(firstBookableDay(data), "2026-12-16");
    assert.equal(firstBookableDay(schedule()), "");
    assert.equal(dayBookable(undefined), false);
  });

  it("stylist yang sibuk menutup jam itu hanya bila dipilih", () => {
    const busy = slot("10:00", { state: "LAST", busyStaff: ["7"] });
    assert.equal(slotBookable(busy), true);
    assert.equal(slotBookable(busy, "8"), true);
    assert.equal(slotBookable(busy, "7"), false);
    assert.equal(slotBookable(slot("10:00", { state: "FULL" })), false);
    assert.equal(slotBookable(slot("10:00", { state: "SOON" })), false);
    assert.equal(slotBookable(undefined), false);
  });

  it("menjelaskan jam yang terlalu dekat hanya di tanggal yang terkena", () => {
    const data = schedule(
      day("2026-12-13", { slots: [slot("11:00", { state: "SOON" }), slot("12:00")] }),
      day(DATE),
    );
    assert.match(leadNotice(data, "2026-12-13") ?? "", /1 jam sebelumnya/);
    assert.equal(leadNotice(data, DATE), null);
    assert.equal(leadNotice(data, "2027-12-13"), null);
  });

  it("jam menit lain memakai slot jam yang sama", () => {
    assert.equal(findSlot(schedule(day(DATE)), DATE, "10:45")?.time, "10:00");
  });

  it("deretan tanggal mulai hari ini dan berhenti di tanggal terakhir", () => {
    const data = schedule(
      day("2026-12-12", { state: "PASSED" }),
      day("2026-12-13"),
      day("2026-12-14", { state: "CLOSED" }),
      day("2026-12-15"),
      day("2027-01-13"),
    );
    const dates = (count: number) => nearestDays(data, count).map((item) => item.date);
    assert.deepEqual(dates(2), ["2026-12-13", "2026-12-14"]);
    assert.deepEqual(dates(14), ["2026-12-13", "2026-12-14", "2026-12-15"]);
  });

  it("tautan ke jam yang sudah terisi tetap membuka tanggalnya, tanpa memilih jam", () => {
    const data = schedule(
      day(DATE, { slots: [slot("09:00", { state: "FULL" }), slot("10:00")] }),
      day("2026-12-18", { state: "CLOSED" }),
    );
    assert.deepEqual(linkedSlot(data, DATE, "10:00"), { date: DATE, time: "10:00" });
    assert.deepEqual(linkedSlot(data, DATE, "09:00"), { date: DATE, time: "" });
    assert.deepEqual(linkedSlot(data, DATE, "aneh"), { date: DATE, time: "" });
    assert.equal(linkedSlot(data, "2026-12-18", "10:00"), null);
    assert.equal(linkedSlot(data, "bukan-tanggal", null), null);
    assert.equal(linkedSlot(data, null, "10:00"), null);
  });
});

describe("peringatan kasir", () => {
  const full = day(DATE, {
    slots: [
      slot("09:00"),
      slot("10:00", { state: "FULL", used: 3, busyStaff: ["7"] }),
      slot("11:00", { state: "CLOSED" }),
    ],
  });
  const choice = { date: DATE, time: "10:15", staffId: "" as const };

  it("kosong bila jamnya longgar", () => {
    assert.deepEqual(scheduleNotices(schedule(full), { ...choice, time: "09:00" }), []);
    assert.deepEqual(scheduleNotices(schedule(full), { ...choice, time: "" }), []);
    assert.deepEqual(scheduleNotices(schedule(), choice), [], "tanggal di luar jadwal");
  });

  it("menyebut jam penuh, tutup, di luar jam, dan stylist yang sibuk", () => {
    const data = schedule(full);
    assert.deepEqual(scheduleNotices(data, { ...choice, staffId: "7", staffName: "Eli" }), [
      "Jam 10.00 sudah terisi 3 dari 3.",
      "Eli sudah ada janji di jam 10.00.",
    ]);
    assert.deepEqual(scheduleNotices(data, { ...choice, time: "11:30" }), [
      "Jam 11.00 ditutup untuk reservasi.",
    ]);
    assert.match(scheduleNotices(data, { ...choice, time: "08:00" })[0], /09\.00–11\.00/);
    const closed = day(DATE, { state: "CLOSED", slots: [slot("09:00", { state: "CLOSED" })] });
    assert.match(scheduleNotices(schedule(closed), choice)[0], /Tanggal ini ditutup/);
  });

  it("reservasi yang dipindah tidak menghitung dirinya sendiri", () => {
    const own = { date: DATE, time: "10:30", staffId: "7" };
    assert.deepEqual(scheduleNotices(schedule(full), { ...choice, staffId: "7" }, own), []);
    const elsewhere = { ...own, date: "2026-12-18" };
    assert.equal(scheduleNotices(schedule(full), { ...choice, staffId: "7" }, elsewhere).length, 2);
  });
});
