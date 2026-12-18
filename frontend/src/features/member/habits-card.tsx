import { useMemo } from "react";
import { CalendarDays, Repeat, Sun, Tags, type LucideIcon } from "lucide-react";
import { IconBadge, type Tone } from "@/components/stat-card";
import { useRequest } from "@/hooks/use-request";
import { listCategories } from "./api";
import { memberHabits, type Visit } from "./history";
import { Card } from "@/components/ui/card";

const percent = new Intl.NumberFormat("id-ID", { style: "percent", maximumFractionDigits: 0 });
const days = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 });

function Row({
  icon,
  tone,
  label,
  value,
  note,
}: {
  icon: LucideIcon;
  tone: Tone;
  label: string;
  value: string;
  note?: string;
}) {
  return (
    <li className="flex items-start gap-3">
      <IconBadge icon={icon} tone={tone} className="size-8" />
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-sm font-semibold">{value}</p>
        {note && <p className="text-xs text-muted-foreground">{note}</p>}
      </div>
    </li>
  );
}

/**
 * Kebiasaan kunjungan member dari riwayatnya (definisi sama dengan analisis RFM SCRUM-24).
 * Kategori dimuat terpisah: bila gagal, baris kategori saja yang hilang.
 */
export function HabitsCard({ visits }: { visits: Visit[] }) {
  const { state } = useRequest("kategori-menu", (signal) => listCategories(signal));
  const categories = useMemo(
    () =>
      state.status === "success"
        ? new Map(state.data.map((category) => [category.id, category.title]))
        : null,
    [state],
  );
  const habits = useMemo(() => memberHabits(visits, categories), [visits, categories]);

  return (
    <Card className="py-0 gap-0 shadow-xs">
      <h3 className="border-b px-5 py-3.5 text-base font-semibold">Kebiasaan Kunjungan</h3>
      <div className="space-y-4 p-5">
        {habits.visitDays === 0 ? (
          <p className="text-sm text-muted-foreground">Belum ada data.</p>
        ) : (
          <ul className="space-y-3.5">
            {habits.gapMedian !== null && (
              <Row
                icon={Repeat}
                tone="green"
                label="Jarak kunjungan"
                value={`Biasanya tiap ±${days.format(habits.gapMedian)} hari`}
                note={`Rata-rata ${days.format(habits.gapAverage ?? 0)} hari`}
              />
            )}
            {habits.weekendShare !== null && (
              <Row
                icon={CalendarDays}
                tone="blue"
                label="Hari favorit"
                value={
                  habits.favoriteDays.length ? habits.favoriteDays.join(" & ") : "Tidak menentu"
                }
              />
            )}
            {habits.weekendShare !== null && (
              <Row
                icon={Sun}
                tone="amber"
                label="Akhir pekan"
                value={`${percent.format(habits.weekendShare)} kunjungan`}
                note="Sabtu dan Minggu"
              />
            )}
            {habits.favoriteCategory && (
              <Row
                icon={Tags}
                tone="violet"
                label="Kategori favorit"
                value={habits.favoriteCategory.name}
                note={`${habits.favoriteCategory.count} item`}
              />
            )}
          </ul>
        )}
        {habits.visitDays > 0 && (
          <p className="text-xs text-muted-foreground">
            {habits.visitDays < 2
              ? "Pola kunjungan muncul setelah member datang di 2 hari berbeda."
              : `Dari ${habits.visitDays} hari kunjungan; beberapa transaksi di hari yang sama dihitung satu.`}
          </p>
        )}
      </div>
    </Card>
  );
}
