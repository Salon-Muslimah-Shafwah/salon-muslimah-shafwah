/**
 * Langkah yang ditampilkan di bawah pesan wawasan.
 *
 * Backend mengirim `action` (kolom `tindakan` di aturan_insight.json). Banyak template pesan
 * sudah memuat saran yang sama, jadi kalimat yang isinya sudah tertulis di pesan dibuang
 * supaya tidak dibaca dua kali. Kalimat bersyarat ("Jika naik…, Jika turun…") juga dibuang:
 * pesannya sudah memuat saran sesuai arah yang terjadi. Kode aturan internal (INS-xx) tidak
 * ditampilkan ke Owner.
 */

const STOP_WORDS = new Set(
  "dan yang untuk itu ini ke di dari dengan atau agar lebih secara lewat bukan karena juga misalnya pada sudah akan bisa ada tidak".split(
    " ",
  ),
);

/** Kata bermakna dalam bentuk dasar kasar (6 huruf pertama), cukup untuk "perlengkapan(nya)". */
function stems(text: string) {
  const words = text.toLowerCase().match(/[a-z]+/g) ?? [];
  return new Set(
    words.filter((word) => word.length >= 3 && !STOP_WORDS.has(word)).map((w) => w.slice(0, 6)),
  );
}

/** Kalimat dianggap sudah tertulis bila separuh atau lebih katanya ada di pesan. */
const COVERED = 0.5;

export function insightSteps(item: { message: string; action?: string | null }) {
  const action = item.action?.trim();
  if (!action) return null;
  const message = stems(item.message);
  const kept = action
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.replace(/\s*\(INS-\d+[^)]*\)/g, "").trim())
    .filter((sentence) => sentence && !/^jika\b/i.test(sentence))
    .filter((sentence) => {
      const words = stems(sentence.replace(/\(.*?\)/g, ""));
      if (!words.size) return false;
      const covered = [...words].filter((word) => message.has(word)).length;
      return covered / words.size < COVERED;
    });
  return kept.length ? kept.join(" ") : null;
}
