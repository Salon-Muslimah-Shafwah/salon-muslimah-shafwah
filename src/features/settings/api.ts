import { api } from "@/lib/api-client";
import type { z } from "zod";
import type { settingsSchema, hoursSchema } from "@/lib/validation";
export function updateSettings(data: z.infer<typeof settingsSchema>) {
  return api.patch("/settings", data);
}
export function updateBusinessHours(data: z.infer<typeof hoursSchema>) {
  return api.patch("/hours", data);
}
export function updateTier(id: string, discountBps: number) {
  return api.patch(`/tiers/${id}`, { discountBps });
}
