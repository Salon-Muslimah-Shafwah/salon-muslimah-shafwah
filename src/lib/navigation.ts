export function safeReturnTo(value?: string) {
  if (!value?.startsWith("/")) return "/akun";
  try {
    const url = new URL(value, "https://shafwah.invalid");
    if (url.origin !== "https://shafwah.invalid" || !["/akun", "/reservasi"].includes(url.pathname))
      return "/akun";
    return `${url.pathname}${url.search}`;
  } catch {
    return "/akun";
  }
}
