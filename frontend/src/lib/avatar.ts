/** Inisial avatar: huruf pertama dari dua kata pertama ("Siti Wulandari" → "SW"). */
export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter((part) => /[\p{L}\p{N}]/u.test(part))
    .slice(0, 2)
    .map((part) => part.match(/[\p{L}\p{N}]/u)?.[0]?.toUpperCase() ?? "")
    .join("");
}

/** Tone avatar. Pink tidak dipakai karena khusus ulang tahun. */
export const AVATAR_TONES = ["green", "blue", "amber", "violet"] as const;
export type AvatarTone = (typeof AVATAR_TONES)[number];

/** Tone tetap per nama (hash FNV-1a), supaya orang yang sama selalu berwarna sama. */
export function avatarTone(name: string): AvatarTone {
  let hash = 0x811c9dc5;
  for (const char of name.trim().toLowerCase()) {
    hash ^= char.codePointAt(0) ?? 0;
    hash = Math.imul(hash, 0x01000193);
  }
  return AVATAR_TONES[(hash >>> 0) % AVATAR_TONES.length];
}
