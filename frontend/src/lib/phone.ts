/**
 * Format No. HP saat diketik. Yang disimpan tetap angka saja (dinormalkan di form/backend);
 * strip hanya untuk tampilan supaya sama dengan contoh "0812-3456-7890".
 */

const MAX_LOCAL_DIGITS = 15;
/** Tanpa awalan 0: 08 + 12 digit = 14 digit lokal (batas `isValidPhone`). */
const MAX_NATIONAL_DIGITS = 13;

export function phoneDigits(value: string) {
  return value.replace(/\D/g, "");
}

function group(digits: string, sizes: number[]) {
  const parts: string[] = [];
  let index = 0;
  for (const size of sizes) {
    if (index >= digits.length) break;
    parts.push(digits.slice(index, index + size));
    index += size;
  }
  if (index < digits.length) parts.push(digits.slice(index));
  return parts.join("-");
}

/**
 * "081234567890" → "0812-3456-7890". Tempelan "+62 812…"/"62812…" menjadi "0812…".
 * Nomor tanpa awalan 0 ("812…") dikelompokkan 3-4-sisa.
 */
export function formatPhone(value: string) {
  let digits = phoneDigits(value);
  if (digits.startsWith("62")) digits = `0${digits.slice(2)}`;
  digits = digits.slice(0, MAX_LOCAL_DIGITS);
  return digits.startsWith("0") ? group(digits, [4, 4]) : group(digits, [3, 4]);
}

/** Kolom dengan awalan +62 tetap: "0812…"/"62812…" → "812-3456-7890". */
export function formatNationalPhone(value: string) {
  let digits = phoneDigits(value);
  if (digits.startsWith("62")) digits = digits.slice(2);
  digits = digits.replace(/^0+/, "").slice(0, MAX_NATIONAL_DIGITS);
  return group(digits, [3, 4]);
}

/** Posisi kursor tepat setelah digit ke-`count` di teks berformat. */
export function caretAfterDigits(text: string, count: number) {
  if (count <= 0) return 0;
  let seen = 0;
  for (let index = 0; index < text.length; index++) {
    if (text[index] >= "0" && text[index] <= "9" && ++seen === count) return index + 1;
  }
  return text.length;
}

/** Teks pencarian yang berisi angka saja (boleh spasi, strip, +, kurung). */
export function isPhoneLike(value: string) {
  return /^[\d\s+\-().]*\d[\d\s+\-().]*$/.test(value.trim());
}

/**
 * Query pencarian pelanggan: "0812-3456" → "8123456", supaya cocok dengan nomor tersimpan
 * "0812…" maupun "62812…" (backend mencari `phoneNumber contains`). Nama dibiarkan apa adanya.
 */
export function phoneSearchTerm(query: string) {
  const trimmed = query.trim();
  if (!isPhoneLike(trimmed)) return trimmed;
  const digits = phoneDigits(trimmed);
  if (digits.length < 4) return digits;
  if (digits.startsWith("62")) return digits.slice(2);
  return digits.replace(/^0/, "");
}
