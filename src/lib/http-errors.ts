export function httpErrorMessage(status: number, code?: string, serverMessage?: string) {
  if (status === 401) return "Sesi berakhir. Silakan masuk kembali.";
  if (status === 403) return "Anda tidak memiliki akses.";
  if (code === "ECONNABORTED") return "Permintaan terlalu lama. Coba lagi.";
  if (!status) return "Koneksi terputus. Periksa jaringan Anda.";
  return serverMessage || "Permintaan gagal. Silakan coba lagi.";
}
