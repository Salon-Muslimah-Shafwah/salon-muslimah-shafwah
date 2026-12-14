import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { MenuItem } from "@/features/kasir/pricing";
import type { Appointment, AppointmentOptions } from "@/types/api";
import {
  appointmentInput,
  cartLinesFor,
  dayLabel,
  dayParts,
  emptyDraft,
  estimateLabel,
  groupByTime,
  monthGrid,
  normalizePhone,
  rescheduleMessage,
  shiftMonth,
  visitSourceFor,
  weekStart,
  whatsappLink,
  whatsappMessage,
  whatsappNumber,
} from "./appointment";

const appointment = (patch: Partial<Appointment> = {}): Appointment => ({
  id: "12",
  code: "RSV-0012",
  customerName: "Zahra Maharani",
  phoneNumber: "081234567890",
  customerId: null,
  customer: null,
  date: "2026-12-03",
  time: "10:00",
  staffId: "3",
  staff: { id: "3", name: "Eli" },
  notes: null,
  source: "FORM",
  status: "CONFIRMED",
  cancelReason: null,
  transactionId: null,
  transaction: null,
  createdAt: "2026-12-01T09:00:00.000+07:00",
  items: [
    {
      treatmentType: "SINGLE",
      refId: "5",
      title: "Creambath B",
      priceType: "Range",
      prices: [50000, 55000],
      active: true,
    },
    {
      treatmentType: "PACKAGE",
      refId: "2",
      title: "Paket Shafwah 2",
      priceType: "Fixed",
      prices: [185000],
      active: true,
    },
  ],
  ...patch,
});

const plain = (text: string) => text.replace(/\s/g, " ");

describe("nomor dan pesan WhatsApp", () => {
  it("menormalkan nomor ke 08… dan 62… untuk wa.me", () => {
    assert.equal(normalizePhone("+62 812-3456-7890"), "081234567890");
    assert.equal(normalizePhone("812 3456 7890"), "081234567890");
    assert.equal(whatsappNumber("0812-3456-7890"), "6281234567890");
  });

  it("menyusun pesan sesuai status", () => {
    assert.match(
      whatsappMessage(appointment()),
      /Halo Kak Zahra, reservasi RSV-0012 .* sudah kami konfirmasi/,
    );
    assert.match(whatsappMessage(appointment()), /Kamis, 3 Des 2026 pukul 10\.00/);
    assert.match(whatsappMessage(appointment({ status: "NEW" })), /masih sesuai\?$/);
    assert.match(
      whatsappMessage(appointment({ status: "CANCELLED", cancelReason: "Jadwal penuh" })),
      /mohon maaf.*\(Jadwal penuh\)/,
    );
    const link = whatsappLink(appointment());
    assert.ok(link.startsWith("https://wa.me/6281234567890?text=Halo%20Kak%20Zahra"));
  });
});

describe("tanggal dan kalender", () => {
  it("memberi label hari tanpa bergeser zona waktu", () => {
    assert.equal(dayLabel("2026-12-03"), "Kamis, 3 Des 2026");
    assert.deepEqual(dayParts("2026-12-01"), { weekday: "Sel", day: "1", month: "Des" });
    assert.equal(weekStart("2026-12-03"), "2026-11-30");
    assert.equal(weekStart("2026-11-30"), "2026-11-30");
    assert.equal(shiftMonth("2026-12", 1), "2027-01");
    assert.equal(shiftMonth("2026-01", -1), "2025-12");
  });

  it("menyusun grid bulan mulai Senin", () => {
    const grid = monthGrid("2026-12");
    assert.equal(grid[0][0], null, "1 Des 2026 hari Selasa");
    assert.equal(grid[0][1], "2026-12-01");
    assert.ok(grid.every((week) => week.length === 7));
    assert.equal(grid.flat().filter(Boolean).length, 31);
  });
});

describe("daftar dan formulir", () => {
  it("mengelompokkan per jam sesuai urutan", () => {
    const groups = groupByTime([
      appointment({ id: "1", time: "09:00" }),
      appointment({ id: "2", time: "09:00" }),
      appointment({ id: "3", time: "13:00" }),
    ]);
    assert.deepEqual(
      groups.map((g) => [g.time, g.items.length]),
      [
        ["09:00", 2],
        ["13:00", 1],
      ],
    );
  });

  it("menjumlahkan estimasi harga", () => {
    const options = {
      treatments: [
        {
          id: "5",
          title: "Creambath B",
          categoryId: "2",
          priceType: "Range",
          prices: [50000, 55000],
        },
        { id: "6", title: "Tanpa harga", categoryId: "2", priceType: null, prices: null },
      ],
      packages: [{ id: "2", title: "Paket Shafwah 2", price: 185000, contents: [] }],
    } satisfies Pick<AppointmentOptions, "treatments" | "packages">;
    assert.equal(plain(estimateLabel(["t-5", "p-2"], options)!), "Rp 235.000–240.000");
    assert.equal(estimateLabel(["t-6"], options), null);
  });

  it("memvalidasi isian publik dan kasir", () => {
    const draft = {
      ...emptyDraft("2026-12-04"),
      customerName: "  Zahra ",
      phone: "812 3456 7890",
      time: "10:00",
      keys: ["t-5", "p-2", "t-5"],
      consent: true,
    };
    const result = appointmentInput(draft, "public");
    assert.ok(result.ok);
    assert.deepEqual(result.input, {
      customerName: "Zahra",
      phoneNumber: "081234567890",
      date: "2026-12-04",
      time: "10:00",
      staffId: null,
      notes: null,
      items: [{ treatmentId: "5" }, { treatmentPackageId: "2" }],
    });
    const failed = appointmentInput({ ...emptyDraft(), phone: "0812" }, "public");
    assert.ok(!failed.ok);
    assert.deepEqual(Object.keys(failed.errors).sort(), [
      "consent",
      "customerName",
      "date",
      "keys",
      "phone",
      "time",
    ]);
    assert.equal(failed.errors.phone, "Nomor WhatsApp belum valid.");
    const staff = appointmentInput({ ...draft, consent: false, time: "10:10" }, "staff");
    assert.ok(!staff.ok && staff.errors.time && !staff.errors.consent);
    assert.ok(appointmentInput({ ...draft, consent: false, time: "10:30" }, "staff").ok);
  });

  it("Catat Reservasi mengirim member yang dipilih; formulir publik tidak", () => {
    const draft = {
      ...emptyDraft("2026-12-04"),
      customerId: "42",
      customerName: "Zahra",
      phone: "0812-3456-7890",
      time: "10:30",
      keys: ["t-5"],
    };
    const staff = appointmentInput(draft, "staff");
    assert.ok(staff.ok);
    assert.equal(staff.input.customerId, "42");
    assert.equal(staff.input.phoneNumber, "081234567890");
    const fresh = appointmentInput({ ...draft, customerId: "" }, "staff");
    assert.ok(fresh.ok && !("customerId" in fresh.input));
    const publik = appointmentInput({ ...draft, consent: true, time: "10:00" }, "public");
    assert.ok(publik.ok && !("customerId" in publik.input));
  });
});

describe("mulai transaksi dari reservasi", () => {
  const menu: MenuItem[] = [
    {
      key: "t-5",
      type: "SINGLE",
      refId: "5",
      title: "Creambath B",
      group: "2",
      priceType: "Range",
      prices: [50000, 55000],
    },
  ];

  it("mengisi item, stylist dan sumber; menu nonaktif dilaporkan", () => {
    const { lines, missing } = cartLinesFor(appointment(), menu, new Set(["3"]));
    assert.equal(lines.length, 1);
    assert.equal(lines[0].price, null, "harga rentang diisi kasir");
    assert.equal(lines[0].staffId, "3");
    assert.deepEqual(missing, ["Paket Shafwah 2"]);
    assert.equal(cartLinesFor(appointment(), menu, new Set()).lines[0].staffId, null);
    assert.equal(visitSourceFor("CHATBOT"), "Formulir Web");
    assert.equal(visitSourceFor("PHONE"), "Reservasi WhatsApp");
    assert.equal(visitSourceFor("GOOGLE_MAPS"), "Reservasi Google Maps");
  });
});

describe("pesan pindah jadwal", () => {
  it("menyebut jadwal lama dan baru, atau stylist saja", () => {
    const before = appointment();
    const moved = rescheduleMessage(before, appointment({ date: "2026-12-04", time: "13:15" }));
    assert.match(moved, /RSV-0012/);
    assert.match(
      moved,
      /dari Kamis, 3 Des 2026 pukul 10\.00 ke Jumat, 4 Des 2026 pukul 13\.15 dengan Eli/,
    );
    const anyone = rescheduleMessage(before, appointment({ staffId: null, staff: null }));
    assert.match(
      anyone,
      /untuk Kamis, 3 Des 2026 pukul 10\.00 sekarang dengan stylist yang tersedia/,
    );
  });
});
