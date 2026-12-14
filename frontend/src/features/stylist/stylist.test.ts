import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Staff } from "@/types/api";
import { activeCount, isActive, sortStylists, stylistInput, toggledStylist } from "./stylist";

const staff = (patch: Partial<Staff>): Staff => ({
  id: "1",
  name: "Ningsih",
  active: true,
  phoneNumber: null,
  role: "Stylist",
  ...patch,
});

describe("isActive", () => {
  it("menganggap data lama tanpa status sebagai aktif", () => {
    assert.equal(isActive({ active: null }), true);
    assert.equal(isActive({ active: true }), true);
    assert.equal(isActive({ active: false }), false);
  });
});

describe("sortStylists", () => {
  it("menaruh yang aktif di atas, lalu urut nama, tanpa mengubah data asal", () => {
    const list = [
      staff({ id: "1", name: "Yuni" }),
      staff({ id: "2", name: "Ani", active: false }),
      staff({ id: "3", name: "Eli" }),
    ];
    assert.deepEqual(
      sortStylists(list).map((item) => item.name),
      ["Eli", "Yuni", "Ani"],
    );
    assert.equal(list[0].name, "Yuni");
  });
});

describe("stylistInput", () => {
  it("stylist baru langsung aktif dengan peran Stylist", () => {
    assert.deepEqual(stylistInput({ name: "  Siti   Aminah ", phone: "" }, null, []), {
      ok: true,
      input: { name: "Siti Aminah", active: true, phoneNumber: null, role: "Stylist" },
    });
  });

  it("menyimpan nomor dalam bentuk 08…", () => {
    const result = stylistInput({ name: "Siti", phone: "+62 812-0000-0000" }, null, []);
    assert.equal(result.ok && result.input.phoneNumber, "081200000000");
  });

  it("menolak nama kosong dan nomor yang tidak valid sekaligus", () => {
    const result = stylistInput({ name: " ", phone: "123" }, null, []);
    assert.ok(!result.ok);
    assert.ok(result.errors.name);
    assert.ok(result.errors.phone);
  });

  it("menolak nama kembar tanpa membedakan huruf besar dan spasi", () => {
    const result = stylistInput({ name: " ningsih ", phone: "" }, null, [staff({})]);
    assert.ok(!result.ok);
    assert.match(result.errors.name!, /Sudah ada stylist/);
  });

  it("mengarahkan ke Aktifkan bila nama kembar sedang nonaktif", () => {
    const result = stylistInput({ name: "Ningsih", phone: "" }, null, [staff({ active: false })]);
    assert.ok(!result.ok);
    assert.match(result.errors.name!, /nonaktif/);
  });

  it("mengubah data tidak mengganti status dan peran, dan boleh memakai namanya sendiri", () => {
    const current = staff({ active: false, role: "Kapster senior" });
    assert.deepEqual(stylistInput({ name: "Ningsih", phone: "" }, current, [current]), {
      ok: true,
      input: { name: "Ningsih", active: false, phoneNumber: null, role: "Kapster senior" },
    });
  });

  it("tidak memaksa nomor lama yang formatnya berbeda selama tidak diubah", () => {
    const current = staff({ phoneNumber: "021555" });
    assert.ok(stylistInput({ name: "Ningsih", phone: "021555" }, current, [current]).ok);
    assert.ok(!stylistInput({ name: "Ningsih", phone: "021556" }, current, [current]).ok);
  });
});

describe("toggledStylist dan activeCount", () => {
  it("mengirim data lengkap dengan status baru", () => {
    assert.deepEqual(toggledStylist(staff({ phoneNumber: "081200000000" }), false), {
      name: "Ningsih",
      active: false,
      phoneNumber: "081200000000",
      role: "Stylist",
    });
  });

  it("menghitung stylist aktif selain yang dipilih", () => {
    const list = [staff({}), staff({ id: "2", active: null }), staff({ id: "3", active: false })];
    assert.equal(activeCount(list), 2);
    assert.equal(activeCount(list, "1"), 1);
  });
});
