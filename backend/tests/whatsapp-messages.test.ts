import { test } from "node:test";
import assert from "node:assert/strict";
import {
  AUTO_CANCEL,
  blockedReason,
  overdueReason,
  reminderOpen,
  reminderText,
  requestText,
  rescheduleText,
  staleReason,
  statusText,
  type MessageAppointment,
} from "../src/lib/whatsapp-messages.js";

const booking: MessageAppointment = {
  code: "RSV-0012",
  customerName: "Nurul Aini",
  status: "CONFIRMED",
  date: "2026-12-19",
  time: "10:00",
  services: ["Facial", "Creambath"],
  staffName: "Prapti",
  cancelReason: null,
  confirmUrl: null,
};

test("teks sesuai status, dengan tanggal dan jam lengkap", () => {
  assert.equal(
    statusText(booking),
    "Halo Kak Nurul, reservasi RSV-0012 di Salon Muslimah Shafwah untuk Sabtu, 19 Des 2026 pukul 10.00 (Facial, Creambath) sudah kami konfirmasi. Sampai bertemu di salon.",
  );
  assert.match(statusText({ ...booking, status: "NEW" }), /sudah menerima .* masih sesuai\?$/);
  assert.match(reminderText(booking), /besok, Sabtu, 19 Des 2026 pukul 10\.00/);
});

test("ditolak, dibatalkan salon, dan dibatalkan pelanggan punya kalimat berbeda", () => {
  const cancelled = { ...booking, status: "CANCELLED" as const, cancelReason: "Jadwal penuh" };
  assert.match(statusText(cancelled, true), /belum bisa kami terima \(jadwal penuh\)/);
  assert.match(statusText(cancelled), /terpaksa kami batalkan \(jadwal penuh\)/);
  const byCustomer = statusText({ ...cancelled, cancelReason: "Pelanggan membatalkan" });
  assert.match(byCustomer, /sesuai permintaan Kakak/);
  assert.doesNotMatch(byCustomer, /maaf/);
});

test("alasan yang diketik kasir tidak ikut terkirim ke pelanggan", () => {
  const text = statusText(
    { ...booking, status: "CANCELLED", cancelReason: "Pelanggan sering tidak datang" },
    true,
  );
  assert.doesNotMatch(text, /sering tidak datang/);
  assert.match(text, /belum bisa kami terima\. Balas/);
  const noted = (cancelReason: string) =>
    statusText({ ...booking, status: "CANCELLED", cancelReason });
  assert.match(noted("Jadwal penuh: titip ke Prapti"), /batalkan \(jadwal penuh\)\. Balas/);
  assert.match(noted("Pelanggan membatalkan: anaknya sakit"), /permintaan Kakak\. Balas/);
});

test("ubah jadwal menyebut jadwal lama dan baru, atau stylist saja", () => {
  const moved = rescheduleText({ date: "2026-12-18", time: "13:00" }, booking);
  assert.match(
    moved,
    /dipindah dari Jumat, 18 Des 2026 pukul 13\.00 ke Sabtu, 19 Des 2026 pukul 10\.00 dengan Prapti\./,
  );
  assert.match(
    rescheduleText(booking, { ...booking, staffName: null }),
    /untuk Sabtu, 19 Des 2026 pukul 10\.00 sekarang dengan stylist yang tersedia\./,
  );
});

test("pesan yang tidak cocok lagi dengan reservasi dianggap basi", () => {
  const now = { day: "2026-12-18", clock: "10:30" };
  const visit = { date: "2026-12-19", time: "10:00" };
  const confirmed = { ...visit, status: "CONFIRMED" as const };
  assert.equal(staleReason({ kind: "CONFIRMED", ...visit }, confirmed, now), null);
  assert.equal(staleReason({ kind: "REMINDER", ...visit }, confirmed, now), null);
  assert.equal(
    staleReason({ kind: "RESCHEDULED", ...visit }, { ...visit, status: "NEW" }, now),
    null,
  );
  const cancelled = { ...visit, status: "CANCELLED" as const };
  assert.match(staleReason({ kind: "CONFIRMED", ...visit }, cancelled, now)!, /Status/);
  assert.equal(staleReason({ kind: "CANCELLED", ...visit }, cancelled, now), null);
  assert.match(
    staleReason({ kind: "CONFIRMED", ...visit }, { ...confirmed, time: "11:00" }, now)!,
    /diubah/,
  );
  const later = { day: "2026-12-19", clock: "10:00" };
  assert.match(staleReason({ kind: "CANCELLED", ...visit }, cancelled, later)!, /lewat/);
  assert.match(
    staleReason({ kind: "REMINDER", ...visit }, confirmed, { day: "2026-12-19", clock: "08:00" })!,
    /sehari sebelum/,
  );
  assert.match(
    staleReason({ kind: "REMINDER", ...visit }, confirmed, { ...now, clock: "20:00" })!,
    /malam/,
  );
});

test("pengingat hanya dari jam yang diatur sampai sebelum malam", () => {
  assert.equal(reminderOpen("09:59", "10:00"), false);
  assert.equal(reminderOpen("10:00", "10:00"), true);
  assert.equal(reminderOpen("19:59", "10:00"), true);
  assert.equal(reminderOpen("20:00", "10:00"), false);
});

test("mode uji hanya melewatkan nomor yang terdaftar", () => {
  const config = { mode: "test" as const, testNumbers: ["081200000001"] };
  assert.equal(blockedReason("081200000001", config), null);
  assert.equal(blockedReason("+62 812-0000-0001", config), null);
  assert.match(blockedReason("081200000002", config)!, /Mode uji/);
  assert.match(blockedReason("081200000001", { mode: "test", testNumbers: [] })!, /Mode uji/);
  assert.equal(blockedReason("081200000002", { mode: "live", testNumbers: [] }), null);
});

test("tautan konfirmasi ikut di pesan selama pelanggan belum mengonfirmasi", () => {
  const confirmUrl = "https://shafwah.com/konfirmasi/abc";
  const request = requestText({ ...booking, status: "NEW", confirmUrl });
  assert.match(request, /sudah menerima reservasi RSV-0012 .* dalam 24 jam .*konfirmasi\/abc/);
  assert.match(
    statusText({ ...booking, confirmUrl }),
    /sudah kami konfirmasi\. .*konfirmasi\/abc$/,
  );
  assert.doesNotMatch(statusText(booking), /tautan/);
});

test("batal otomatis: teks menyebut pihak yang belum mengonfirmasi", () => {
  const auto = (cancelReason: string) =>
    statusText({ ...booking, status: "CANCELLED", cancelReason });
  assert.match(auto(AUTO_CANCEL.ADMIN), /maaf.* belum sempat kami konfirmasi/);
  assert.match(auto(AUTO_CANCEL.CUSTOMER), /belum ada konfirmasi dari Kakak dalam 24 jam/);
});

test("batas waktu batal otomatis", () => {
  const wall = (value: string) => new Date(`${value}:00Z`);
  const created = wall("2026-12-20T10:00");
  const fresh = {
    date: "2026-12-25",
    time: "10:00",
    status: "NEW" as const,
    createdAt: created,
    awaitingCustomer: true,
    linkSentAt: null as Date | null,
  };
  const check = (patch: object, now: string) => overdueReason({ ...fresh, ...patch }, wall(now));
  // Admin belum mengonfirmasi.
  assert.equal(check({}, "2026-12-21T09:59"), null);
  assert.equal(check({}, "2026-12-21T10:00"), AUTO_CANCEL.ADMIN);
  const night = { createdAt: wall("2026-12-20T23:00") };
  assert.equal(check(night, "2026-12-21T23:30"), null, "tidak tengah malam");
  assert.equal(check(night, "2026-12-22T07:59"), null);
  assert.equal(check(night, "2026-12-22T08:00"), AUTO_CANCEL.ADMIN);
  // Jadwal sudah dekat.
  const soon = { date: "2026-12-20", time: "13:00" };
  assert.equal(check(soon, "2026-12-20T12:29"), null);
  assert.equal(check(soon, "2026-12-20T12:30"), AUTO_CANCEL.ADMIN);
  assert.equal(check(soon, "2026-12-20T13:00"), null, "jamnya sudah tiba, tidak bisa dikabari");
  // Pelanggan belum mengonfirmasi.
  const confirmed = { status: "CONFIRMED", linkSentAt: wall("2026-12-20T15:00") };
  assert.equal(check(confirmed, "2026-12-21T14:59"), null, "dihitung sejak tautannya terkirim");
  assert.equal(check(confirmed, "2026-12-21T15:00"), AUTO_CANCEL.CUSTOMER);
  assert.equal(check({ ...confirmed, linkSentAt: null }, "2026-12-24T12:00"), null);
  assert.equal(check({ ...confirmed, awaitingCustomer: false }, "2026-12-24T12:00"), null);
  assert.equal(check(confirmed, "2026-12-25T10:00"), null, "pelanggan yang datang tetap dilayani");
  for (const status of ["DONE", "CANCELLED"])
    assert.equal(check({ ...confirmed, status }, "2026-12-24T12:00"), null);
});
