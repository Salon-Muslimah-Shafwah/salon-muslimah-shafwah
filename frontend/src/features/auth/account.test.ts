import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Admin } from "@/types/api";
import { accountInput, needsCurrentPassword, type AccountDraft } from "./account";

const admin: Admin = {
  id: "1",
  name: "Admin",
  username: "admin",
  phoneNumber: null,
  isOwner: true,
  demoData: true,
};
const draft = (patch: Partial<AccountDraft> = {}): AccountDraft => ({
  name: "Admin",
  username: "admin",
  password: "",
  repeat: "",
  currentPassword: "",
  ...patch,
});
const errorsOf = (patch: Partial<AccountDraft>) => {
  const result = accountInput(draft(patch), admin);
  return result.ok ? {} : result.errors;
};

describe("accountInput", () => {
  it("tanpa perubahan menghasilkan isi kosong", () => {
    assert.deepEqual(accountInput(draft(), admin), { ok: true, input: {} });
  });

  it("ganti nama saja tidak perlu kata sandi sekarang", () => {
    assert.equal(needsCurrentPassword(draft({ name: "Ibu" }), admin), false);
    assert.deepEqual(accountInput(draft({ name: " Ibu " }), admin), {
      ok: true,
      input: { name: "Ibu" },
    });
  });

  it("ganti nama pengguna atau kata sandi perlu kata sandi sekarang", () => {
    assert.ok(errorsOf({ username: "owner" }).currentPassword);
    assert.ok(errorsOf({ password: "rahasia-baru-1", repeat: "rahasia-baru-1" }).currentPassword);
    assert.deepEqual(
      accountInput(
        draft({
          username: "owner",
          password: "rahasia-baru-1",
          repeat: "rahasia-baru-1",
          currentPassword: "lama",
        }),
        admin,
      ),
      {
        ok: true,
        input: { username: "owner", password: "rahasia-baru-1", currentPassword: "lama" },
      },
    );
  });

  it("menolak kata sandi pendek, terlalu panjang, atau sama dengan yang sekarang", () => {
    assert.match(errorsOf({ password: "pendek", repeat: "pendek" }).password!, /minimal 12/);
    const long = "é".repeat(37);
    assert.match(errorsOf({ password: long, repeat: long }).password!, /terlalu panjang/);
    const same = "kata-sandi-lama";
    assert.match(
      errorsOf({ password: same, repeat: same, currentPassword: same }).password!,
      /berbeda/,
    );
  });

  it("menolak ketik ulang yang berbeda atau tanpa kata sandi baru", () => {
    assert.equal(
      errorsOf({ password: "rahasia-baru-1", repeat: "rahasia-baru-2" }).repeat,
      "Kata sandi tidak sama.",
    );
    assert.ok(errorsOf({ repeat: "rahasia-baru-1" }).repeat);
  });

  it("menolak nama dan nama pengguna kosong", () => {
    const errors = errorsOf({ name: " ", username: " ", currentPassword: "lama" });
    assert.ok(errors.name);
    assert.ok(errors.username);
  });
});
