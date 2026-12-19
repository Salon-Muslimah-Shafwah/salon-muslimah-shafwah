import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { newAccountInput, resetPasswordErrors, type NewAccountDraft } from "./accounts";

const draft = (patch: Partial<NewAccountDraft> = {}): NewAccountDraft => ({
  name: " Asesor ",
  username: " cecily ",
  password: "tempuser1234",
  repeat: "tempuser1234",
  ...patch,
});
const errorsOf = (patch: Partial<NewAccountDraft>) => {
  const result = newAccountInput(draft(patch));
  return result.ok ? {} : result.errors;
};

describe("newAccountInput", () => {
  it("merapikan nama dan username, kata sandi dikirim apa adanya", () => {
    assert.deepEqual(newAccountInput(draft()), {
      ok: true,
      input: { name: "Asesor", username: "cecily", password: "tempuser1234" },
    });
  });
  it("mewajibkan semua kolom", () => {
    assert.deepEqual(errorsOf({ name: " ", username: "", password: "", repeat: "" }), {
      name: "Isi nama.",
      username: "Isi nama pengguna.",
      password: "Isi kata sandi.",
    });
  });
  it("kata sandi minimal 12 karakter, sama seperti backend", () => {
    assert.equal(
      errorsOf({ password: "tempuser", repeat: "tempuser" }).password,
      "Kata sandi minimal 12 karakter.",
    );
  });
  it("ketik ulang harus sama", () => {
    assert.equal(errorsOf({ repeat: "tempuser12345" }).repeat, "Kata sandi tidak sama.");
  });
  it("username tanpa spasi", () => {
    assert.equal(
      errorsOf({ username: "ce cily" }).username,
      "Nama pengguna tidak boleh berisi spasi.",
    );
  });
});

describe("resetPasswordErrors", () => {
  it("lolos bila kata sandi valid dan sama", () => {
    assert.deepEqual(resetPasswordErrors("kata-sandi-baru", "kata-sandi-baru"), {});
  });
  it("menolak kosong, pendek, atau tidak sama", () => {
    assert.deepEqual(resetPasswordErrors("", ""), { password: "Isi kata sandi baru." });
    assert.deepEqual(resetPasswordErrors("pendek", "pendek2"), {
      password: "Kata sandi minimal 12 karakter.",
      repeat: "Kata sandi tidak sama.",
    });
  });
});
