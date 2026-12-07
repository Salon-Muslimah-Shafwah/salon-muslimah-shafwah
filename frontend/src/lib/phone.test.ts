import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  caretAfterDigits,
  formatNationalPhone,
  formatPhone,
  isPhoneLike,
  phoneDigits,
  phoneSearchTerm,
} from "./phone";

describe("formatPhone", () => {
  it("mengikuti contoh 0812-3456-7890 saat diketik bertahap", () => {
    const typed = "081234567890";
    const steps = [...typed].map((_, index) => formatPhone(typed.slice(0, index + 1)));
    assert.deepEqual(steps, [
      "0",
      "08",
      "081",
      "0812",
      "0812-3",
      "0812-34",
      "0812-345",
      "0812-3456",
      "0812-3456-7",
      "0812-3456-78",
      "0812-3456-789",
      "0812-3456-7890",
    ]);
    assert.equal(formatPhone("0812345678901"), "0812-3456-78901");
  });

  it("menerima tempelan berformat apa pun dan membatasi 15 digit", () => {
    assert.equal(formatPhone("+62 812-3456-7890"), "0812-3456-7890");
    assert.equal(formatPhone("62812 3456 7890"), "0812-3456-7890");
    assert.equal(formatPhone("0812 3456 7890"), "0812-3456-7890");
    assert.equal(formatPhone("812345"), "812-345");
    assert.equal(phoneDigits(formatPhone("0".repeat(20))).length, 15);
    assert.equal(formatPhone(""), "");
  });
});

describe("formatNationalPhone (kolom +62)", () => {
  it("membuang 0/62 di depan dan mengelompokkan 3-4-sisa", () => {
    assert.equal(formatNationalPhone("81234567890"), "812-3456-7890");
    assert.equal(formatNationalPhone("081234567890"), "812-3456-7890");
    assert.equal(formatNationalPhone("+62 812 3456 7890"), "812-3456-7890");
    assert.equal(formatNationalPhone("8123"), "812-3");
    assert.equal(phoneDigits(formatNationalPhone("8".repeat(20))).length, 13);
  });
});

describe("kursor dan pencarian", () => {
  it("kursor setelah digit ke-n melewati strip", () => {
    assert.equal(caretAfterDigits("0812-3456-7890", 0), 0);
    assert.equal(caretAfterDigits("0812-3456-7890", 4), 4);
    assert.equal(caretAfterDigits("0812-3456-7890", 5), 6);
    assert.equal(caretAfterDigits("0812-3456-7890", 12), 14);
    assert.equal(caretAfterDigits("0812", 9), 4);
  });

  it("query No. HP dicari tanpa strip dan tanpa awalan 0/62", () => {
    assert.equal(phoneSearchTerm("0812-3456"), "8123456");
    assert.equal(phoneSearchTerm("+62 812 3456"), "8123456");
    assert.equal(phoneSearchTerm(" 08 "), "08");
    assert.equal(phoneSearchTerm("Zahra"), "Zahra");
    assert.equal(phoneSearchTerm("Zahra 0812"), "Zahra 0812");
    assert.ok(isPhoneLike("0812-34"));
    assert.ok(!isPhoneLike("Eka"));
    assert.ok(!isPhoneLike(" - "));
  });
});
