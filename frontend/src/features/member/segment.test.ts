import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  activityLabel,
  greetingList,
  greetingMessage,
  matchesSearch,
  whatsappLink,
  whatsappNumber,
} from "./segment";

describe("segmen member", () => {
  it("daftar perlu disapa: At Risk dulu, lalu Potensial, belanja terbesar dulu", () => {
    const list = greetingList([
      { id: "1", segment: "Potensial" as const, monetary: 900 },
      { id: "2", segment: "Champions" as const, monetary: 5000 },
      { id: "3", segment: "At Risk" as const, monetary: 100 },
      { id: "4", segment: "At Risk" as const, monetary: 700 },
      { id: "5", segment: "Tidak Aktif" as const, monetary: 50 },
    ]);
    assert.deepEqual(
      list.map((m) => m.id),
      ["4", "3", "1"],
    );
  });

  it("nomor WhatsApp dinormalkan ke 62…, nomor tidak wajar ditolak", () => {
    assert.equal(whatsappNumber("0812-3456-7890"), "6281234567890");
    assert.equal(whatsappNumber("+62 812 3456 7890"), "6281234567890");
    assert.equal(whatsappNumber("81234567890"), "6281234567890");
    assert.equal(whatsappNumber("021-555-1234"), null);
    assert.equal(whatsappNumber("0812"), null);
    assert.equal(whatsappNumber(""), null);
  });

  it("tautan wa.me membawa pesan ter-encode; null bila nomor tidak valid", () => {
    const link = whatsappLink("081234567890", "Halo Kak & salam");
    assert.equal(link, "https://wa.me/6281234567890?text=Halo%20Kak%20%26%20salam");
    assert.equal(whatsappLink("123", "Halo"), null);
  });

  it("pesan sapaan memakai nama depan tanpa gelar dan tanpa janji promo", () => {
    const risk = greetingMessage("Ibu Rahma Lestari", "At Risk");
    assert.match(risk, /^Assalamu'alaikum Kak Rahma,/);
    assert.match(risk, /belum mampir/);
    assert.doesNotMatch(risk, /promo|diskon/i);
    assert.match(greetingMessage("Zahra", "Potensial"), /Terima kasih sudah pernah berkunjung/);
  });

  it("pencarian nama atau nomor tanpa awalan 0/62", () => {
    const member = { name: "Rahma Lestari", phoneNumber: "081234560101" };
    assert.ok(matchesSearch(member, "rahma"));
    assert.ok(matchesSearch(member, "0812-3456"));
    assert.ok(matchesSearch(member, "+62 812 3456 0101"));
    assert.ok(!matchesSearch(member, "zahra"));
    assert.ok(!matchesSearch(member, "08"));
    assert.ok(matchesSearch(member, " "));
  });

  it("label aktivitas", () => {
    assert.equal(
      activityLabel({ frequency: 4, recencyDays: 12 }, 180),
      "Datang 4 hari dalam 180 hari terakhir · terakhir 12 hari lalu",
    );
    assert.match(activityLabel({ frequency: 1, recencyDays: 0 }, 180), /terakhir hari ini$/);
  });
});
