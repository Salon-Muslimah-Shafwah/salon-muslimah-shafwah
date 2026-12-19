import type { Admin } from "@/types/api";

export interface AccountDraft {
  name: string;
  username: string;
  password: string;
  repeat: string;
  currentPassword: string;
}

/** Isi `PATCH /me`: hanya kolom yang berubah. */
export interface AccountInput {
  name?: string;
  username?: string;
  password?: string;
  currentPassword?: string;
}

export type AccountErrors = Partial<Record<keyof AccountDraft, string>>;

export const MIN_PASSWORD = 12;
/** Batas bcrypt, dihitung dalam byte seperti di backend. */
const MAX_PASSWORD_BYTES = 72;

/** Aturan kata sandi baru yang sama dengan backend (min. 12 karakter, maks. 72 byte). */
export function passwordError(password: string) {
  if (password.length < MIN_PASSWORD) return `Kata sandi minimal ${MIN_PASSWORD} karakter.`;
  if (new TextEncoder().encode(password).length > MAX_PASSWORD_BYTES)
    return "Kata sandi terlalu panjang (maksimal 72 karakter biasa).";
  return null;
}

/** Mengganti nama pengguna atau kata sandi perlu kata sandi sekarang; ganti nama saja tidak. */
export function needsCurrentPassword(draft: AccountDraft, admin: Admin) {
  return !!draft.password || draft.username.trim() !== admin.username;
}

export function accountInput(
  draft: AccountDraft,
  admin: Admin,
): { ok: true; input: AccountInput } | { ok: false; errors: AccountErrors } {
  const errors: AccountErrors = {};
  const name = draft.name.trim();
  const username = draft.username.trim();

  if (!name) errors.name = "Isi nama.";
  else if (name.length > 255) errors.name = "Nama maksimal 255 karakter.";
  if (!username) errors.username = "Isi nama pengguna.";
  else if (username.length > 255) errors.username = "Nama pengguna maksimal 255 karakter.";

  if (draft.password) {
    const invalid = passwordError(draft.password);
    if (invalid) errors.password = invalid;
    else if (draft.password === draft.currentPassword)
      errors.password = "Kata sandi baru harus berbeda dari yang sekarang.";
  }
  if (draft.password !== draft.repeat)
    errors.repeat = draft.password ? "Kata sandi tidak sama." : "Isi dulu kata sandi baru di atas.";
  if (needsCurrentPassword(draft, admin) && !draft.currentPassword)
    errors.currentPassword = "Isi kata sandi sekarang.";

  if (Object.keys(errors).length) return { ok: false, errors };
  const input: AccountInput = {};
  if (name !== admin.name) input.name = name;
  if (username !== admin.username) input.username = username;
  if (draft.password) input.password = draft.password;
  if (input.username || input.password) input.currentPassword = draft.currentPassword;
  return { ok: true, input };
}
