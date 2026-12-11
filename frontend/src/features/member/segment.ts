import type { MemberSegment, SegmentMember } from "@/types/api";

export type { MemberSegment };

/**
 * Arti dan saran tiap segmen RFM, dari notebook SCRUM-24 (Aqilla). Nama segmen dibiarkan seperti
 * di notebook supaya sama dengan wawasan dan laporan tim DS.
 */
export const SEGMENT_META: Record<
  MemberSegment,
  {
    description: string;
    advice: string | null;
    tone: "green" | "blue" | "violet" | "amber" | "muted";
  }
> = {
  Champions: {
    description: "Baru datang, sering datang, dan belanjanya besar.",
    advice: "Jaga hubungan: ucapan terima kasih atau prioritas jadwal.",
    tone: "green",
  },
  Loyal: {
    description: "Masih rutin datang.",
    advice: null,
    tone: "blue",
  },
  Potensial: {
    description: "Masih aktif, tetapi jarang datang.",
    advice: "Ajak datang lagi untuk menaikkan frekuensi kunjungan.",
    tone: "violet",
  },
  "At Risk": {
    description: "Dulu sering datang, kini mulai menjauh.",
    advice: "Sapa lewat WhatsApp dengan pengingat yang personal.",
    tone: "amber",
  },
  "Tidak Aktif": {
    description: "Jarang datang dan sudah lama tidak berkunjung.",
    advice: null,
    tone: "muted",
  },
};

export const SEGMENT_ORDER: MemberSegment[] = [
  "Champions",
  "Loyal",
  "Potensial",
  "At Risk",
  "Tidak Aktif",
];

/** Segmen yang perlu disapa (INS-10 dan INS-13). At Risk didahulukan karena paling mendesak. */
export const NEEDS_GREETING: MemberSegment[] = ["At Risk", "Potensial"];

export function needsGreeting(segment: MemberSegment) {
  return NEEDS_GREETING.includes(segment);
}

/** Daftar "Perlu disapa": At Risk dulu, lalu Potensial; di dalamnya belanja terbesar dulu. */
export function greetingList<T extends Pick<SegmentMember, "segment" | "monetary">>(members: T[]) {
  return members
    .filter((member) => needsGreeting(member.segment))
    .sort(
      (a, b) =>
        NEEDS_GREETING.indexOf(a.segment) - NEEDS_GREETING.indexOf(b.segment) ||
        b.monetary - a.monetary,
    );
}

/** Saring daftar segmen menurut nama atau no. HP (angka saja, awalan 0/62 diabaikan). */
export function matchesSearch(member: Pick<SegmentMember, "name" | "phoneNumber">, term: string) {
  const query = term.trim().toLowerCase();
  if (!query) return true;
  if (member.name.toLowerCase().includes(query)) return true;
  const digits = query.replace(/\D/g, "").replace(/^(62|0)/, "");
  return digits.length >= 3 && member.phoneNumber.replace(/\D/g, "").includes(digits);
}

/** "0812…" / "+62 812…" / "812…" → "62812…"; null bila bukan nomor HP Indonesia yang wajar. */
export function whatsappNumber(phone: string) {
  const digits = phone.replace(/\D/g, "");
  const local = digits.startsWith("62") ? digits.slice(2) : digits.replace(/^0/, "");
  if (!local.startsWith("8") || local.length < 9 || local.length > 13) return null;
  return `62${local}`;
}

/** Nama sapaan: kata pertama, tanpa gelar umum. */
export function callName(name: string) {
  const words = name.trim().split(/\s+/);
  const first = /^(ibu|bu|hj\.?|hajjah)$/i.test(words[0] ?? "") ? words[1] : words[0];
  return first ?? name.trim();
}

/** Pesan sapaan ramah, tanpa menjanjikan promo (promo belum ditetapkan Owner). */
export function greetingMessage(name: string, segment: MemberSegment) {
  const opening = `Assalamu'alaikum Kak ${callName(name)}, ini dari Salon Muslimah Shafwah.`;
  const body =
    segment === "At Risk"
      ? "Sudah cukup lama Kakak belum mampir, semoga Kakak sehat selalu."
      : "Terima kasih sudah pernah berkunjung ke salon kami.";
  return `${opening} ${body} Kalau ingin perawatan, Kakak bisa balas pesan ini untuk atur jadwal. Terima kasih.`;
}

export function whatsappLink(phone: string, message: string) {
  const number = whatsappNumber(phone);
  return number ? `https://wa.me/${number}?text=${encodeURIComponent(message)}` : null;
}

/** "Datang 4 hari dalam 180 hari terakhir · terakhir 12 hari lalu" */
export function activityLabel(
  member: Pick<SegmentMember, "frequency" | "recencyDays">,
  lookbackDays: number,
) {
  const last = member.recencyDays === 0 ? "hari ini" : `${member.recencyDays} hari lalu`;
  return `Datang ${member.frequency} hari dalam ${lookbackDays} hari terakhir · terakhir ${last}`;
}
