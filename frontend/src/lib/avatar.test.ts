import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { AVATAR_TONES, avatarTone, initials } from "./avatar";

describe("avatar", () => {
  it("inisial dari dua kata pertama", () => {
    assert.equal(initials("Siti Wulandari"), "SW");
    assert.equal(initials("eli"), "E");
    assert.equal(initials("  Dewi   Fauziah Lestari "), "DF");
    assert.equal(initials("(Bu) Rina"), "BR");
    assert.equal(initials(""), "");
  });

  it("tone tetap untuk nama yang sama, tanpa beda huruf besar/kecil", () => {
    assert.equal(avatarTone("Siti Wulandari"), avatarTone("siti wulandari "));
    assert.ok(AVATAR_TONES.includes(avatarTone("Prapti")));
  });

  it("nama berbeda tersebar ke beberapa tone", () => {
    const names = [
      "Eli",
      "Prapti",
      "Siti",
      "Dewi",
      "Rina",
      "Mega",
      "Laila",
      "Zahra",
      "Sari",
      "Amelia",
    ];
    assert.ok(new Set(names.map(avatarTone)).size >= 3);
  });
});
