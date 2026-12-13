import { test } from "node:test";
import assert from "node:assert/strict";
import {
  answerParts,
  appendMessage,
  CHAT_HISTORY_LIMIT,
  cleanMessage,
  withoutAdminLink,
  type ChatMessage,
} from "./chat";

test("input dirapikan dan dipotong 1.000 karakter", () => {
  assert.equal(cleanMessage("   "), "");
  assert.equal(cleanMessage("  Jam buka?  "), "Jam buka?");
  assert.equal(cleanMessage("x".repeat(1200)).length, 1000);
});

test("transkrip memberi id berurutan dan dibatasi", () => {
  let list: ChatMessage[] = [];
  list = appendMessage(list, { role: "user", text: "halo" });
  list = appendMessage(list, { role: "bot", text: "hai", reservation: true });
  assert.deepEqual(
    list.map((m) => [m.id, m.role]),
    [
      [1, "user"],
      [2, "bot"],
    ],
  );
  for (let i = 0; i < CHAT_HISTORY_LIMIT + 5; i += 1)
    list = appendMessage(list, { role: "user", text: String(i) });
  assert.equal(list.length, CHAT_HISTORY_LIMIT);
  assert.equal(list.at(-1)!.text, String(CHAT_HISTORY_LIMIT + 4));
  assert.equal(new Set(list.map((m) => m.id)).size, CHAT_HISTORY_LIMIT);
});

test("tautan http(s) dipisah, tanda baca di ujung tetap teks", () => {
  assert.deepEqual(answerParts("Hubungi admin: https://wa.me/123. Terima kasih"), [
    { kind: "text", value: "Hubungi admin: " },
    { kind: "link", label: "https://wa.me/123", href: "https://wa.me/123" },
    { kind: "text", value: ". Terima kasih" },
  ]);
  assert.deepEqual(answerParts("(lihat http://a.test/x)"), [
    { kind: "text", value: "(lihat " },
    { kind: "link", label: "http://a.test/x", href: "http://a.test/x" },
    { kind: "text", value: ")" },
  ]);
  assert.deepEqual(answerParts(""), []);
});

test("tebal, butir, dan tautan berlabel ditampilkan rapi", () => {
  assert.deepEqual(answerParts("Pilihan:\n- **Hair Spa B** · Rp65.000"), [
    { kind: "text", value: "Pilihan:\n• " },
    { kind: "bold", value: "Hair Spa B" },
    { kind: "text", value: " · Rp65.000" },
  ]);
  assert.deepEqual(answerParts("[Hubungi admin](https://wa.me/123)"), [
    { kind: "link", label: "Hubungi admin", href: "https://wa.me/123" },
  ]);
});

test("selain http(s), tautan dan HTML tetap teks biasa", () => {
  for (const text of [
    "javascript:alert(1) bukan tautan",
    "[klik](javascript:alert(1))",
    "<img src=x onerror=alert(1)>",
    "2 ** 3 dan **belum ditutup",
  ])
    assert.deepEqual(answerParts(text), [{ kind: "text", value: text }]);
});

test("ajakan menghubungi admin dibuang untuk kasir, tautan lain tetap", () => {
  assert.equal(
    withoutAdminLink(
      "Harga Rp95.000.\n\n[Hubungi admin Shafwah di WhatsApp](https://wa.me/62?text=a)",
    ),
    "Harga Rp95.000.",
  );
  const other = "Lihat [peta](https://maps.example/x) dulu.";
  assert.equal(withoutAdminLink(other), other);
  const only = "[Hubungi admin](https://wa.me/62)";
  assert.equal(withoutAdminLink(only), only);
});
