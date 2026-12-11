import { test } from "node:test";
import assert from "node:assert/strict";
import {
  appendMessage,
  CHAT_HISTORY_LIMIT,
  cleanMessage,
  linkParts,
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
  assert.deepEqual(linkParts("Hubungi admin: https://wa.me/123. Terima kasih"), [
    { kind: "text", value: "Hubungi admin: " },
    { kind: "link", value: "https://wa.me/123" },
    { kind: "text", value: ". Terima kasih" },
  ]);
  assert.deepEqual(linkParts("(lihat http://a.test/x)"), [
    { kind: "text", value: "(lihat " },
    { kind: "link", value: "http://a.test/x" },
    { kind: "text", value: ")" },
  ]);
  assert.deepEqual(linkParts("javascript:alert(1) bukan tautan"), [
    { kind: "text", value: "javascript:alert(1) bukan tautan" },
  ]);
  assert.deepEqual(linkParts(""), []);
});
