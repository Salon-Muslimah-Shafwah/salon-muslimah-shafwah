/**
 * Segmentasi RFM member (SCRUM-24, notebook `analisis_rfm_segmentasi.ipynb`), dihitung ulang dari DB.
 * Skor R/F/M adalah rank persentil (metode average, seperti pandas `rank(pct=True)`) dikali 5 lalu
 * dibulatkan ke atas, dibatasi 1..5. Ambang segmen adalah kesepakatan tim DS, bukan standar baku.
 */

/** Jendela kunjungan yang dinilai; mencakup seluruh data sintetis 16 Jun–31 Okt 2026. */
export const RFM_LOOKBACK_DAYS = 180;

export const SEGMENTS = ["Champions", "Loyal", "Potensial", "At Risk", "Tidak Aktif"] as const;
export type Segment = (typeof SEGMENTS)[number];

export interface MemberActivity {
  id: string;
  /** Tanggal kunjungan terakhir (YYYY-MM-DD). */
  lastVisit: string;
  /** Jumlah tanggal unik berkunjung. */
  frequency: number;
  /** Total harga item pada jendela. */
  monetary: number;
}

export interface ScoredMember extends MemberActivity {
  recencyDays: number;
  r: number;
  f: number;
  m: number;
  segment: Segment;
}

export interface SegmentSummary {
  members: number;
  spend: number;
  counts: Record<Segment, number>;
  spendBySegment: Record<Segment, number>;
}

const DAY = 86400000;

/** Skor 1..5 dari rank persentil; nilai kembar mendapat rank rata-rata. Nilai besar = skor besar. */
export function rfmScores(values: number[]) {
  const n = values.length;
  const order = values.map((value, index) => ({ value, index })).sort((a, b) => a.value - b.value);
  const scores = new Array<number>(n);
  for (let i = 0; i < n;) {
    let j = i;
    while (j + 1 < n && order[j + 1].value === order[i].value) j++;
    const averageRank = (i + 1 + (j + 1)) / 2;
    const score = Math.min(5, Math.max(1, Math.ceil((averageRank / n) * 5)));
    for (let k = i; k <= j; k++) scores[order[k].index] = score;
    i = j + 1;
  }
  return scores;
}

export function segmentOf(r: number, f: number): Segment {
  if (r >= 3 && f >= 3) return r >= 4 && f >= 4 ? "Champions" : "Loyal";
  if (r <= 2 && f >= 3) return "At Risk";
  if (r >= 3 && f <= 2) return "Potensial";
  return "Tidak Aktif";
}

/** Recency dihitung dari tanggal acuan (hari terakhir jendela), lalu R/F/M dan segmen per member. */
export function scoreMembers(rows: MemberActivity[], refDate: string): ScoredMember[] {
  const ref = new Date(`${refDate}T00:00:00Z`).getTime();
  const recency = rows.map((row) =>
    Math.round((ref - new Date(`${row.lastVisit}T00:00:00Z`).getTime()) / DAY),
  );
  const r = rfmScores(recency.map((days) => -days));
  const f = rfmScores(rows.map((row) => row.frequency));
  const m = rfmScores(rows.map((row) => row.monetary));
  return rows.map((row, i) => ({
    ...row,
    recencyDays: recency[i],
    r: r[i],
    f: f[i],
    m: m[i],
    segment: segmentOf(r[i], f[i]),
  }));
}

/** Urutan daftar: segmen (Champions → Tidak Aktif), lalu belanja terbesar, lalu kunjungan terbaru. */
export function sortSegmentMembers<
  T extends Pick<ScoredMember, "segment" | "monetary" | "recencyDays" | "id">,
>(rows: T[]) {
  return [...rows].sort(
    (a, b) =>
      SEGMENTS.indexOf(a.segment) - SEGMENTS.indexOf(b.segment) ||
      b.monetary - a.monetary ||
      a.recencyDays - b.recencyDays ||
      Number(a.id) - Number(b.id),
  );
}

export function summarizeSegments(rows: Pick<ScoredMember, "segment" | "monetary">[]) {
  const zero = () => Object.fromEntries(SEGMENTS.map((s) => [s, 0])) as Record<Segment, number>;
  const summary: SegmentSummary = {
    members: rows.length,
    spend: 0,
    counts: zero(),
    spendBySegment: zero(),
  };
  for (const row of rows) {
    summary.spend += row.monetary;
    summary.counts[row.segment] += 1;
    summary.spendBySegment[row.segment] += row.monetary;
  }
  return summary;
}
