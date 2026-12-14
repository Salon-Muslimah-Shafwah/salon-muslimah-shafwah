import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Catalog, VoucherTemplate } from "@/types/api";
import { excludableMenu, excludedIds, excludedKeys } from "./excluded";

const catalog = {
  categories: [],
  treatments: [
    { id: "17", title: "Smoothing", active: true },
    { id: "3", title: "Creambath B", active: true },
    { id: "8", title: "Menu Lama", active: false },
  ],
  packages: [{ id: "3", title: "Paket Hair 1", active: true }],
} as unknown as Catalog;

const template = (value: Partial<VoucherTemplate>) =>
  ({ appliesToAll: true, treatments: [], packages: [], ...value }) as VoucherTemplate;

describe("menu yang tidak ikut diskon ulang tahun", () => {
  it("template baru langsung mengecualikan smoothing", () => {
    assert.deepEqual(excludedKeys(catalog, null), ["SINGLE:17"]);
  });

  it("template yang sudah ada dipakai apa adanya", () => {
    assert.deepEqual(excludedKeys(catalog, template({})), []);
    const saved = template({
      treatments: [{ treatmentId: "8" }],
      packages: [{ treatmentPackageId: "3" }],
    });
    assert.deepEqual(excludedKeys(catalog, saved), ["SINGLE:8", "PACKAGE:3"]);
    assert.deepEqual(
      excludableMenu(catalog, saved).map((item) => item.title),
      ["Creambath B", "Menu Lama", "Paket Hair 1", "Smoothing"],
    );
  });

  it("daftar milik voucher khusus menu tertentu tidak dibaca sebagai pengecualian", () => {
    const only = template({ appliesToAll: false, treatments: [{ treatmentId: "3" }] });
    assert.deepEqual(excludedKeys(catalog, only), []);
  });

  it("ID menu satuan dan paket dipisah saat dikirim", () => {
    assert.deepEqual(excludedIds(["SINGLE:3", "PACKAGE:3", "SINGLE:17"]), {
      treatmentIds: ["3", "17"],
      packageIds: ["3"],
    });
  });
});
