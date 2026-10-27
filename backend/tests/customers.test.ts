import { test } from "node:test";
import assert from "node:assert/strict";
import {
  customerSchema,
  customerFiltersSchema,
  idSchema,
  saleSchema,
  loginSchema,
} from "../src/lib/validation.js";

test("profil sesuai PDF menerima tanggal lahir nullable dan menolak atribut akun lama", () => {
  const profile = {
    name: "Pelanggan",
    address: "Bogor",
    phoneNumber: "081234567890",
    birthDate: "2000-02-29",
  };
  assert.equal(customerSchema.parse(profile).birthDate, "2000-02-29");
  assert.equal(customerSchema.parse({ ...profile, birthDate: null }).birthDate, null);
  for (const birthDate of ["2001-02-29", "2099-01-01", "2000-02-30"])
    assert.equal(customerSchema.safeParse({ ...profile, birthDate }).success, false);
  assert.equal(customerSchema.safeParse({ ...profile, email: "old@example.com" }).success, false);
  assert.equal(customerFiltersSchema.safeParse({ birthdayDay: "29" }).success, false);
  assert.deepEqual(customerFiltersSchema.parse({ birthdayMonth: "2", birthdayDay: "29" }), {
    page: 1,
    limit: 20,
    birthdayMonth: 2,
    birthdayDay: 29,
  });
});
test("batas ID bigint dan payload transaksi tidak menerima ID/pembayaran palsu", () => {
  assert.equal(idSchema.parse("9223372036854775807"), "9223372036854775807");
  for (const id of [1, "0", "01", "-1", "9223372036854775808", "1.5"])
    assert.equal(idSchema.safeParse(id).success, false);
  assert.equal(
    loginSchema.safeParse({ email: "old@example.com", password: "password" }).success,
    false,
  );
  const data = {
    requestKey: "00000000-0000-4000-8000-000000000001",
    customerId: "1",
    employeeId: "1",
    paymentMethod: "TRANSFER",
    items: [{ treatmentType: "SINGLE", treatmentId: "1", employeeId: "1" }],
  };
  assert.equal(saleSchema.safeParse(data).success, false);
  assert.equal(saleSchema.safeParse({ ...data, verified: true }).success, true);
  assert.equal(saleSchema.safeParse({ ...data, verified: true, actualPrice: 1 }).success, false);
  assert.equal(
    saleSchema.safeParse({
      ...data,
      verified: true,
      items: [{ ...data.items[0], treatmentPackageId: "1" }],
    }).success,
    false,
  );
});
