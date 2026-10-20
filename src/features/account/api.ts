import { api } from "@/lib/api-client";
import type { z } from "zod";
import type { profileSchema, registerSchema } from "@/lib/validation";
import type { Me } from "@/types/api";
export function loadAccount() {
  return api.get<Me>("/me");
}
export function saveProfile(data: z.infer<typeof profileSchema>) {
  return api.patch("/me", data);
}
export function createAccount(data: z.infer<typeof registerSchema>) {
  return api.post("/register", data);
}
