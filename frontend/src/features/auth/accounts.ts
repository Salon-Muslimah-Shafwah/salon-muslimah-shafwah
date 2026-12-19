import { passwordError } from "./account";

/** Form "Tambah akun" di Kelola akun. */
export interface NewAccountDraft {
  name: string;
  username: string;
  password: string;
  repeat: string;
}
export type NewAccountErrors = Partial<Record<keyof NewAccountDraft, string>>;
/** Isi `POST /admins`. */
export interface NewAccountInput {
  name: string;
  username: string;
  password: string;
}

export const emptyNewAccount: NewAccountDraft = {
  name: "",
  username: "",
  password: "",
  repeat: "",
};

function repeatError(password: string, repeat: string) {
  if (password === repeat) return null;
  return password ? "Kata sandi tidak sama." : "Isi dulu kata sandi di atas.";
}

export function newAccountInput(
  draft: NewAccountDraft,
): { ok: true; input: NewAccountInput } | { ok: false; errors: NewAccountErrors } {
  const errors: NewAccountErrors = {};
  const name = draft.name.trim();
  const username = draft.username.trim();
  if (!name) errors.name = "Isi nama.";
  else if (name.length > 255) errors.name = "Nama maksimal 255 karakter.";
  if (!username) errors.username = "Isi nama pengguna.";
  else if (username.length > 255) errors.username = "Nama pengguna maksimal 255 karakter.";
  else if (/\s/.test(username)) errors.username = "Nama pengguna tidak boleh berisi spasi.";
  const password = draft.password ? passwordError(draft.password) : "Isi kata sandi.";
  if (password) errors.password = password;
  const repeat = repeatError(draft.password, draft.repeat);
  if (repeat) errors.repeat = repeat;
  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, input: { name, username, password: draft.password } };
}

/** Form "Reset kata sandi" akun lain. */
export function resetPasswordErrors(password: string, repeat: string) {
  const errors: { password?: string; repeat?: string } = {};
  const invalid = password ? passwordError(password) : "Isi kata sandi baru.";
  if (invalid) errors.password = invalid;
  const mismatch = repeatError(password, repeat);
  if (mismatch) errors.repeat = mismatch;
  return errors;
}
