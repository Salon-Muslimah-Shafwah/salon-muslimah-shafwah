import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { CashClosing, ClosingDay } from "@/types/api";
import {
  cashDifference,
  closingInput,
  closingReportLines,
  countedCash,
  denominationTotal,
  draftFromClosing,
  emptyDraft,
  expectedCash,
  signedRupiah,
  statusOf,
  uncheckedMethods,
  type ClosingDraft,
} from "./closing";

const last = { amount: 200000, date: "2026-12-02" };
const draft = (patch: Partial<ClosingDraft> = {}): ClosingDraft => ({
  ...emptyDraft("MANUAL"),
  openingCash: 200000,
  actualCash: 815000,
  ...patch,
});
const sales = (qris: number, transfer: number) =>
  ({
    CASH: { count: 11, total: 620000 },
    QRIS: { count: qris, total: qris * 50000 },
    TRANSFER: { count: transfer, total: transfer * 90000 },
    transactionCount: 11 + qris + transfer,
    total: 0,
  }) satisfies ClosingDay["sales"];

describe("kas seharusnya dan selisih (contoh mockup 14)", () => {
  it("modal awal + penjualan tunai − kas keluar", () => {
    assert.equal(expectedCash(draft(), 620000, null), 820000);
    assert.equal(expectedCash(draft({ cashOut: 20000 }), 620000, null), 800000);
    assert.equal(expectedCash(draft({ openingMode: "AUTO" }), 620000, last), 820000);
    assert.equal(expectedCash(draft({ openingMode: "AUTO" }), 620000, null), null);
    assert.equal(expectedCash(draft({ openingCash: null }), 620000, null), null);
  });

  it("selisih dan status Sesuai/Lebih/Kurang", () => {
    assert.equal(cashDifference(815000, 820000), -5000);
    assert.equal(statusOf(-5000), "DEFICIT");
    assert.equal(statusOf(10000), "SURPLUS");
    assert.equal(statusOf(0), "MATCH");
    assert.equal(signedRupiah(-5000), "− Rp 5.000");
    assert.equal(signedRupiah(10000), "+ Rp 10.000");
    assert.equal(signedRupiah(0), "Rp 0");
    assert.equal(cashDifference(0.3, 0.1 + 0.2), 0, "tanpa galat pecahan desimal");
  });

  it("bantu hitung pecahan mengisi uang di laci", () => {
    const counts = { 100000: 5, 50000: 4, 20000: 4, 10000: 3, 5000: 1 };
    assert.equal(denominationTotal(counts, null), 815000);
    assert.equal(denominationTotal(counts, 1500), 816500);
    assert.equal(countedCash(draft({ useCounter: true, counts, coins: null })), 815000);
    assert.equal(countedCash(draft({ useCounter: false, counts })), 815000);
  });
});

describe("closingInput", () => {
  const context = { cashSales: 620000, lastOpening: null };

  it("selisih wajib catatan; sesuai tidak", () => {
    const missing = closingInput(draft(), context);
    assert.equal(missing.ok, false);
    assert.deepEqual(!missing.ok && missing.errors, { notes: "Isi catatan selisih." });
    const ok = closingInput(draft({ notes: " Kembalian kurang " }), context);
    assert.ok(ok.ok);
    assert.equal(ok.input.notes, "Kembalian kurang");
    assert.equal(ok.input.openingCash, 200000);
    assert.equal(ok.input.denominations, null);
    assert.ok(closingInput(draft({ actualCash: 820000 }), context).ok);
  });

  it("modal awal: manual wajib diisi, otomatis butuh riwayat", () => {
    const manual = closingInput(draft({ openingCash: null }), context);
    assert.equal(!manual.ok && manual.errors.openingCash, "Isi modal awal.");
    const auto = closingInput(draft({ openingMode: "AUTO" }), context);
    assert.match(!auto.ok ? auto.errors.openingCash! : "", /Pilih Manual/);
    const withLast = closingInput(draft({ openingMode: "AUTO", actualCash: 820000 }), {
      ...context,
      lastOpening: last,
    });
    assert.ok(withLast.ok);
    assert.equal(withLast.input.openingCashMode, "AUTO");
    assert.equal(withLast.input.openingCash, null, "nominal otomatis diambil server");
  });

  it("kas keluar wajib keterangan dan tidak melebihi kas", () => {
    const noNote = closingInput(draft({ cashOut: 20000, actualCash: 800000 }), context);
    assert.equal(!noNote.ok && noNote.errors.cashOutNote, "Isi keterangan kas keluar.");
    const ok = closingInput(
      draft({ cashOut: 20000, cashOutNote: "Beli sabun", actualCash: 800000 }),
      context,
    );
    assert.ok(ok.ok);
    assert.equal(ok.input.cashOut, 20000);
    const tooMuch = closingInput(draft({ cashOut: 900000, cashOutNote: "Setor" }), context);
    assert.match(!tooMuch.ok ? tooMuch.errors.cashOut! : "", /melebihi/);
    const stale = closingInput(draft({ cashOutNote: "lupa dihapus", actualCash: 820000 }), context);
    assert.ok(stale.ok);
    assert.equal(stale.input.cashOutNote, null, "keterangan dibuang bila kas keluar kosong");
  });

  it("pecahan dikirim hanya yang terisi", () => {
    const result = closingInput(
      draft({ useCounter: true, counts: { 100000: 8, 20000: 1, 5000: 0 }, coins: 0 }),
      context,
    );
    assert.ok(result.ok);
    assert.equal(result.input.actualCash, 820000);
    assert.deepEqual(result.input.denominations, { counts: { "100000": 8, "20000": 1 }, coins: 0 });
    const empty = closingInput(draft({ actualCash: null }), context);
    assert.equal(!empty.ok && empty.errors.actualCash, "Isi jumlah uang di laci.");
  });

  it("checklist non-tunai hanya untuk metode yang ada transaksinya", () => {
    assert.deepEqual(uncheckedMethods(draft(), sales(6, 2)), ["QRIS", "Transfer"]);
    assert.deepEqual(uncheckedMethods(draft({ qrisChecked: true }), sales(6, 2)), ["Transfer"]);
    assert.deepEqual(uncheckedMethods(draft(), sales(0, 0)), []);
  });
});

const closing: CashClosing = {
  id: "7",
  date: "2026-11-30",
  openingCash: 200000,
  openingCashSource: "AUTO",
  cashSales: 620000,
  cashOut: 20000,
  cashOutNote: "Beli sabun cuci rambut",
  expectedCash: 800000,
  actualCash: 795000,
  difference: -5000,
  status: "DEFICIT",
  notes: "Kembalian pelanggan kurang Rp 5.000",
  sales: {
    CASH: { count: 11, total: 620000 },
    QRIS: { count: 6, total: 410000 },
    TRANSFER: { count: 2, total: 185000 },
  },
  qrisChecked: true,
  transferChecked: false,
  denominations: { counts: { "100000": 7, "50000": 1, "20000": 2, "5000": 1 }, coins: 0 },
  cashierName: "Admin Demo",
  createdAt: "2026-11-30T17:05:12.000+07:00",
  updatedAt: "2026-11-30T17:05:12.000+07:00",
};

describe("laporan dan koreksi", () => {
  it("laporan 58mm memuat ringkasan dan selisih dalam 32 kolom", () => {
    const lines = closingReportLines(closing);
    assert.ok(
      lines.every((line) => line.length <= 32),
      lines.join("\n"),
    );
    const text = lines.join("\n");
    assert.match(text, /Tgl {3}: 30\/11\/2026/);
    assert.match(text, /Tutup : 17\.05\n/);
    assert.match(text, /TOTAL {4}19 trx +1\.215\.000/);
    assert.match(text, /Modal awal \(oto\) +200\.000/);
    assert.match(text, /Kas keluar +-20\.000/);
    assert.match(text, /Selisih +-5\.000/);
    assert.match(text, /Status +Kurang/);
    assert.match(text, /Transfer dicocokkan +Belum/);
    const corrected = closingReportLines({
      ...closing,
      updatedAt: "2026-11-30T18:10:00.000+07:00",
    });
    assert.match(corrected.join("\n"), /Tutup : 17\.05 \(koreksi 18\.10\)/);
  });

  it("koreksi mulai dari nilai yang tersimpan", () => {
    const next = draftFromClosing(closing);
    assert.equal(next.openingMode, "AUTO");
    assert.equal(next.useCounter, true);
    assert.equal(denominationTotal(next.counts, next.coins), 795000);
    assert.equal(next.cashOutNote, "Beli sabun cuci rambut");
    assert.equal(next.notes, closing.notes);
  });
});
