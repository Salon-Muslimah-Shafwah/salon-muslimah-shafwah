import { test } from "node:test";
import assert from "node:assert/strict";
import {
  customerFiltersSchema,
  customerSchema,
  profileSchema,
  registerSchema,
  treatmentHistorySchema,
} from "../src/lib/validation.js";
import { birthDateValue, customerDto } from "../src/lib/customer-dates.js";

test("birth dates validate calendar days and use the current Jakarta date", (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2030-01-01T18:00:00Z").getTime() });
  const profile = { name: "Pelanggan", phone: "081234567890" };
  for (const dateOfBirth of ["2024-02-29", "2030-01-02", null, undefined]) {
    assert.equal(profileSchema.safeParse({ ...profile, dateOfBirth }).success, true);
  }
  for (const dateOfBirth of [
    "2023-02-29",
    "2030-01-03",
    "0000-01-01",
    "1990-13-01",
    "1990-01-01T00:00:00Z",
    "",
  ]) {
    assert.equal(profileSchema.safeParse({ ...profile, dateOfBirth }).success, false, dateOfBirth);
  }
  const data = { ...profile, dateOfBirth: "2000-02-29" };
  assert.equal(customerSchema.parse(data).dateOfBirth, data.dateOfBirth);
  assert.equal(
    registerSchema.parse({ ...data, email: "tes@example.com", password: "password-aman-12" })
      .dateOfBirth,
    data.dateOfBirth,
  );
  assert.deepEqual(customerDto({ id: "member", dateOfBirth: birthDateValue("2000-02-29")! }), {
    id: "member",
    dateOfBirth: "2000-02-29",
  });
  assert.equal(customerDto({ dateOfBirth: null }).dateOfBirth, null);
  assert.equal(birthDateValue(undefined), undefined);
  assert.equal(birthDateValue(null), null);
});

test("customer queries reject invalid birthdays, filters and pagination", () => {
  assert.deepEqual(customerFiltersSchema.parse({}), { q: "", active: true, page: 1, limit: 20 });
  assert.equal(
    customerFiltersSchema.parse({ birthdayMonth: "2", birthdayDay: "29", active: "false" }).active,
    false,
  );
  for (const input of [
    { birthdayMonth: "2", birthdayDay: "30" },
    { birthdayMonth: "4", birthdayDay: "31" },
    { birthdayDay: "15" },
    { birthdayMonth: "13" },
    { birthdayMonth: "0" },
    { birthdayMonth: ["2", "3"] },
    { active: "all" },
    { active: true },
    { page: "0" },
    { page: "1.5" },
    { page: "10001" },
    { limit: "101" },
  ])
    assert.equal(customerFiltersSchema.safeParse(input).success, false, JSON.stringify(input));
});

test("treatment history filters use inclusive ordered calendar dates", () => {
  assert.equal(treatmentHistorySchema.parse({ from: "2024-02-29", to: "2024-02-29" }).limit, 20);
  for (const input of [
    { from: "2024-03-01", to: "2024-02-29" },
    { from: "2023-02-29" },
    { to: "not-a-date" },
    { limit: "0" },
  ]) {
    assert.equal(treatmentHistorySchema.safeParse(input).success, false);
  }
});
