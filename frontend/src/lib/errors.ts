import { isAxiosError } from "axios";

/** Ambil pesan berbahasa Indonesia dari respons backend ({ message }). */
export function errorMessage(error: unknown, fallback = "Terjadi kesalahan. Silakan coba lagi.") {
  if (isAxiosError<{ message?: string }>(error)) {
    if (error.response?.data?.message) return error.response.data.message;
    if (!error.response) return "Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.";
  }
  return fallback;
}

/** 409: data di server sudah berubah, misalnya jam reservasi keburu penuh. */
export function isConflict(error: unknown) {
  return isAxiosError(error) && error.response?.status === 409;
}

export function isUnauthorized(error: unknown) {
  return isAxiosError(error) && error.response?.status === 401;
}

/** Pembayaran ini sudah tersimpan di percobaan sebelumnya; server menyertakan id transaksinya. */
export function savedSaleId(error: unknown) {
  return isAxiosError<{ saleId?: string }>(error) && error.response?.status === 409
    ? (error.response.data.saleId ?? null)
    : null;
}
