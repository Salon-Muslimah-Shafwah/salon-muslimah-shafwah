import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import type { WhatsappMessage, WhatsappOverview } from "@/types/api";
import {
  automaticNotice,
  canSend,
  messageSummary,
  messageTime,
  pollInterval,
  REMINDER_TIMES,
} from "./whatsapp";

const now = new Date("2026-12-13T15:00:00+07:00");
const message = (patch: Partial<WhatsappMessage> = {}): WhatsappMessage => ({
  id: "7",
  kind: "CONFIRMED",
  status: "SENT",
  reason: null,
  at: "2026-12-13T14:05:00.000+07:00",
  ...patch,
});
const overview = (patch: Partial<WhatsappOverview> = {}): WhatsappOverview => ({
  enabled: true,
  mode: "live",
  testNumberCount: 0,
  state: "CONNECTED",
  phone: "081234567890",
  name: "Salon",
  restriction: null,
  settings: {
    sendConfirmed: true,
    sendCancelled: true,
    sendRescheduled: true,
    sendReminder: true,
    autoCancel: true,
    reminderTime: "10:00",
  },
  counts: { pending: 0, sentToday: 0, failedToday: 0 },
  ...patch,
});

describe("status pesan WhatsApp", () => {
  it("menulis jam saja untuk hari ini, tanggal untuk hari lain", () => {
    assert.equal(messageTime("2026-12-13T14:05:00.000+07:00", now), "14.05");
    assert.equal(messageTime("2026-12-12T09:30:00.000+07:00", now), "12 Des 09.30");
    assert.equal(messageTime("2026-12-13T00:10:00.000+07:00", now), "00.10");
  });

  it("menjelaskan terkirim, menunggu, gagal, dan sengaja tidak dikirim", () => {
    assert.equal(messageSummary(message(), now), "Kabar WhatsApp terkirim 14.05");
    assert.match(messageSummary(message({ kind: "REMINDER" }), now), /^Pengingat/);
    assert.match(messageSummary(message({ status: "SENDING" }), now), /menunggu/);
    assert.equal(
      messageSummary(message({ status: "FAILED", reason: "Nomor tidak terdaftar." }), now),
      "WhatsApp gagal terkirim. Nomor tidak terdaftar.",
    );
    assert.match(
      messageSummary(message({ status: "SKIPPED", reason: "Mode uji." }), now),
      /tidak dikirim\. Mode uji/,
    );
  });
});

describe("keterangan setelah mengubah reservasi", () => {
  const before = { whatsapp: null };
  const saved = { whatsapp: message({ status: "PENDING" }) };

  it("tidak menawarkan tombol manual bila pesan otomatis jalan", () => {
    assert.deepEqual(automaticNotice(before, saved, overview()), {
      text: "Pelanggan dikabari otomatis lewat WhatsApp.",
      manual: false,
    });
  });

  it("menawarkan tombol manual bila gateway belum siap atau pesan dilewati", () => {
    assert.equal(automaticNotice(before, saved, overview({ state: "SCAN" }))?.manual, true);
    const restricted = overview({ restriction: { until: null } });
    assert.equal(canSend(restricted), false);
    assert.equal(automaticNotice(before, saved, restricted)?.manual, true);
    const skipped = { whatsapp: message({ status: "SKIPPED", reason: "Mode uji." }) };
    assert.deepEqual(automaticNotice(before, skipped, overview()), {
      text: "WhatsApp tidak dikirim. Mode uji.",
      manual: true,
    });
  });

  it("pesan lama bukan kabar untuk perubahan ini", () => {
    assert.equal(automaticNotice(saved, saved, overview()), null);
    assert.equal(automaticNotice(before, { whatsapp: null }, overview()), null);
  });
});

describe("pengaturan halaman", () => {
  it("memuat ulang cepat saat menunggu scan atau antrean jalan", () => {
    assert.equal(pollInterval(overview({ state: "SCAN" })), 3_000);
    const counts = { pending: 2, sentToday: 0, failedToday: 0 };
    assert.equal(pollInterval(overview({ counts })), 5_000);
    assert.equal(pollInterval(overview({ counts, state: "UNREACHABLE" })), 30_000);
    assert.equal(pollInterval(overview()), 30_000);
  });

  it("jam pengingat 08.00 sampai 18.00", () => {
    assert.equal(REMINDER_TIMES[0], "08:00");
    assert.equal(REMINDER_TIMES.at(-1), "18:00");
    assert.equal(REMINDER_TIMES.length, 11);
  });
});
