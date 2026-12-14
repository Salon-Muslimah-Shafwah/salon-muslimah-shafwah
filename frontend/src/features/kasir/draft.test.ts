import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { cartReducer, emptyCart, type CartState } from "./cart";
import { DRAFT_MAX_AGE, parseDraft, restoreDraft, serializeDraft } from "./draft";
import type { MenuItem } from "./pricing";
import { customer } from "./test-fixtures";

const menu = (over: Partial<MenuItem>): MenuItem => ({
  key: "t-1",
  type: "SINGLE",
  refId: "1",
  title: "Creambath",
  group: "1",
  priceType: "Fixed",
  prices: [75000],
  ...over,
});
const range = menu({
  key: "t-2",
  refId: "2",
  title: "Smoothing",
  priceType: "Range",
  prices: [200000, 400000],
});
const cart: CartState = {
  ...emptyCart,
  customer,
  lines: [
    { key: "line-1", item: menu({}), price: 75000, staffId: "7" },
    { key: "line-2", item: range, price: 250000, staffId: "8" },
  ],
};
const now = Date.UTC(2026, 11, 14);
const staff = new Set(["7", "8"]);

describe("pesanan yang belum dibayar", () => {
  it("kembali utuh setelah halaman dimuat ulang, dengan kunci transaksi yang sama", () => {
    const draft = parseDraft(serializeDraft(cart, "kunci", now), now + 1000);
    assert.ok(draft);
    assert.equal(draft.requestKey, "kunci");
    const { cart: restored, removed, repriced } = restoreDraft(draft, [menu({}), range], staff);
    assert.equal(restored.customer?.id, customer.id);
    assert.deepEqual(
      restored.lines.map((line) => [line.item.title, line.price, line.staffId]),
      [
        ["Creambath", 75000, "7"],
        ["Smoothing", 250000, "8"],
      ],
    );
    assert.deepEqual([removed, repriced], [[], []]);
  });

  it("memakai harga terbaru dan membuang menu atau stylist yang sudah nonaktif", () => {
    const draft = parseDraft(serializeDraft(cart, "k", now), now)!;
    const result = restoreDraft(draft, [menu({ prices: [90000] })], new Set(["8"]));
    assert.deepEqual(result.removed, ["Smoothing"]);
    assert.deepEqual(result.repriced, ["Creambath"]);
    assert.deepEqual(
      result.cart.lines.map((line) => [line.price, line.staffId]),
      [[90000, null]],
    );
    const narrowed = restoreDraft(draft, [{ ...range, prices: [300000, 400000] }], staff);
    assert.equal(narrowed.cart.lines[0].price, null);
  });

  it("kunci baris tidak bentrok dengan menu yang ditambahkan sesudahnya", () => {
    const draft = parseDraft(serializeDraft(cart, "k", now), now)!;
    const { cart: restored } = restoreDraft(draft, [menu({}), range], staff);
    const next = cartReducer(
      cartReducer(restored, { type: "add", item: menu({}), price: 75000, staffId: null }),
      { type: "add", item: menu({}), price: 75000, staffId: null },
    );
    assert.equal(new Set(next.lines.map((line) => line.key)).size, 4);
  });

  it("mengabaikan draf kosong, rusak, atau yang sudah lama", () => {
    assert.equal(parseDraft(null, now), null);
    assert.equal(parseDraft("{rusak", now), null);
    assert.equal(parseDraft('{"cart":{}}', now), null);
    assert.equal(parseDraft(serializeDraft(emptyCart, "k", now), now), null);
    assert.equal(parseDraft(serializeDraft(cart, "k", now), now + DRAFT_MAX_AGE + 1), null);
  });
});
