const rupiah = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

/** Format Rupiah sesuai DESIGN.md: "Rp 150.000". */
export function formatRupiah(value: number) {
  return rupiah.format(value);
}

export function formatPriceRange(min: number, max: number) {
  return min === max
    ? formatRupiah(min)
    : `${formatRupiah(min)}–${rupiah.format(max).replace(/^Rp\s?/, "")}`;
}

const longDate = new Intl.DateTimeFormat("id-ID", {
  weekday: "long",
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Jakarta",
});
const shortDate = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Jakarta",
});

/** "Selasa, 1 Des 2026" */
export function formatToday(date = new Date()) {
  return longDate.format(date);
}

/** "18 Nov 2026" dari string ISO atau YYYY-MM-DD. */
export function formatDate(value: string) {
  const date = new Date(value.length === 10 ? `${value}T00:00:00+07:00` : value);
  return Number.isNaN(date.getTime()) ? "-" : shortDate.format(date);
}

/** Samarkan nomor HP di daftar: 0812-****-7890. */
export function maskPhone(phone: string) {
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 8) return phone;
  return `${digits.slice(0, 4)}-****-${digits.slice(-4)}`;
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}
