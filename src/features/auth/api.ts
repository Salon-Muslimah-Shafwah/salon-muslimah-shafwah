import { http } from "@/lib/axios";
import { api } from "@/lib/api-client";

const formHeaders = {
  "Content-Type": "application/x-www-form-urlencoded",
  "X-Auth-Return-Redirect": "1",
};

export async function login(email: string, password: string) {
  const { csrfToken } = await api.get<{ csrfToken: string }>("/auth/csrf");
  const form = new URLSearchParams({
    csrfToken,
    email,
    password,
    callbackUrl: `${window.location.origin}/akun`,
  });
  const result = await http.post<{ url: string }>("/auth/callback/credentials", form, {
    headers: formHeaders,
  });
  if (
    !result.data.url ||
    new URL(result.data.url, window.location.origin).searchParams.has("error")
  ) {
    throw new Error("Email atau kata sandi tidak sesuai. Silakan coba lagi.");
  }
}

export async function logout() {
  const { csrfToken } = await api.get<{ csrfToken: string }>("/auth/csrf");
  await http.post("/auth/signout", new URLSearchParams({ csrfToken }), { headers: formHeaders });
  // A full reload discards protected client state after the session cookie is removed.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.assign("/");
}
