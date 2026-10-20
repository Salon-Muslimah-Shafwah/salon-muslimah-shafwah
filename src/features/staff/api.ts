import { api } from "@/lib/api-client";
import type { z } from "zod";
import type { staffCreateSchema, staffUpdateSchema } from "@/lib/validation";
export function addStaff(data: z.infer<typeof staffCreateSchema>) {
  return api.post("/staff", data);
}
export function saveStaff(id: string, data: z.infer<typeof staffUpdateSchema>) {
  return api.patch(`/staff/${id}`, data);
}
