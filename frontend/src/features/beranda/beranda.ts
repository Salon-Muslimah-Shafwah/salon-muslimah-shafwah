import { addDays, shortDayLabel } from "@/features/reservasi/appointment";
import { dayBookable, slotBookable, type Schedule } from "@/features/reservasi/schedule";
import { formatPriceRange, formatRupiah } from "@/lib/format";
import type { AppointmentOptions, ScheduleDay } from "@/types/api";

export interface PriceRow {
  /** Kunci yang sama dengan `ServicePicker`: "t-…" menu, "p-…" paket. */
  key: string;
  title: string;
  price: string;
  contents: string | null;
}

export interface PriceGroup {
  id: string;
  title: string;
  rows: PriceRow[];
}

/** Menu per kategori seperti di formulir reservasi; paket paling akhir, kategori kosong dilewati. */
export function priceGroups({
  categories,
  treatments,
  packages,
}: Pick<AppointmentOptions, "categories" | "treatments" | "packages">): PriceGroup[] {
  const groups = categories.map((category) => ({
    id: category.id,
    title: category.title.replace(/^Perawatan\s+/i, ""),
    rows: treatments
      .filter((treatment) => treatment.categoryId === category.id)
      .map((treatment) => ({
        key: `t-${treatment.id}`,
        title: treatment.title,
        price: treatment.prices?.length
          ? formatPriceRange(Math.min(...treatment.prices), Math.max(...treatment.prices))
          : "Harga di kasir",
        contents: null,
      })),
  }));
  return [
    ...groups,
    {
      id: "paket",
      title: "Paket",
      rows: packages.map((pack) => ({
        key: `p-${pack.id}`,
        title: pack.title,
        price: formatRupiah(pack.price),
        contents: pack.contents.join(", ") || null,
      })),
    },
  ]
    .filter((group) => group.rows.length > 0)
    .sort(
      (a, b) =>
        Number(a.id === "paket") - Number(b.id === "paket") || b.rows.length - a.rows.length,
    );
}

/** Hari pertama yang masih punya jam kosong, beserta judul kartunya. */
export function nextFreeDay(schedule: Schedule): { day: ScheduleDay; title: string } | null {
  const day = [...schedule.days.values()].find(
    (item) => dayBookable(item) && item.slots.some((slot) => slotBookable(slot)),
  );
  if (!day) return null;
  if (day.date === schedule.today) return { day, title: "Hari ini masih kosong" };
  if (day.date === addDays(schedule.today, 1)) return { day, title: "Besok masih kosong" };
  return { day, title: "Jadwal kosong terdekat" };
}

const WEEKDAYS = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];
const weekday = (date: string) => (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;

export interface HoursRow {
  label: string;
  first: string;
  last: string;
  today: boolean;
}

/**
 * Jam janji pertama dan terakhir per hari, diambil dari jadwal tujuh hari ke depan. Hari berurutan
 * yang jamnya sama digabung ("Senin–Kamis").
 */
export function bookingHours(schedule: Schedule): HoursRow[] {
  const week: (ScheduleDay | undefined)[] = Array(7).fill(undefined);
  for (const day of schedule.days.values()) {
    if (day.date < schedule.today || !day.slots.length) continue;
    week[weekday(day.date)] ??= day;
  }
  const todayIndex = weekday(schedule.today);
  const rows: (HoursRow & { from: number; to: number })[] = [];
  week.forEach((day, index) => {
    if (!day) return;
    const first = day.slots[0].time;
    const last = day.slots[day.slots.length - 1].time;
    const previous = rows[rows.length - 1];
    if (previous && previous.to === index - 1 && previous.first === first && previous.last === last)
      previous.to = index;
    else rows.push({ label: "", first, last, today: false, from: index, to: index });
  });
  return rows.map(({ from, to, first, last }) => ({
    label: from === to ? WEEKDAYS[from] : `${WEEKDAYS[from]}–${WEEKDAYS[to]}`,
    first,
    last,
    today: from <= todayIndex && todayIndex <= to,
  }));
}

/** Hari yang ditutup salon sampai batas jadwal, misalnya "Min, 27 Des". */
export function closedDays(schedule: Schedule) {
  return [...schedule.days.values()]
    .filter((day) => day.date >= schedule.today && day.state === "CLOSED")
    .map((day) => shortDayLabel(day.date));
}
