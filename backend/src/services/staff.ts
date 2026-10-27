import type { z } from "zod";
import { db } from "../db.js";
import { allow, type Actor } from "../lib/rules.js";
import type { staffSchema } from "../lib/validation.js";

export async function listStaff(actor: Actor) {
  allow(actor, ["OWNER"]);
  return db.staff.findMany({ orderBy: { name: "asc" } });
}
export async function saveStaff(actor: Actor, data: z.infer<typeof staffSchema>, id?: bigint) {
  allow(actor, ["OWNER"]);
  return id ? db.staff.update({ where: { id }, data }) : db.staff.create({ data });
}
