import { isAxiosError } from "axios";

/** Ambil pesan berbahasa Indonesia dari respons backend ({ message }). */
export function errorMessage(error: unknown, fallback = "Terjadi kesalahan. Silakan coba lagi.") {
  if (isAxiosError<{ message?: string }>(error)) {
    if (error.response?.data?.message) return error.response.data.message;
    if (!error.response) return "Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.";
  }
  return fallback;
}

export function isUnauthorized(error: unknown) {
  return isAxiosError(error) && error.response?.status === 401;
}
