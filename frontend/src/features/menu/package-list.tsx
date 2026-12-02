import { CircleCheck, CircleOff, Pencil } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PACKAGE_COMMISSION } from "@/features/kasir/commission";
import { formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Category, Id, TreatmentPackage } from "@/types/api";
import { categoryTitle, filterPackages } from "./catalog";
import { ListToolbar, type ListFilters } from "./service-list";

const VISIBLE_ITEMS = 4;

/** Tab "Paket": kartu per paket dengan harga, komisi R-02, isi paket, dan aksi. */
export function PackageList({
  packages,
  categories,
  filters,
  onFilters,
  busyId,
  onEdit,
  onToggle,
}: {
  packages: TreatmentPackage[];
  categories: Category[];
  filters: ListFilters;
  onFilters: (filters: ListFilters) => void;
  busyId: Id | null;
  onEdit: (pack: TreatmentPackage) => void;
  onToggle: (pack: TreatmentPackage) => void;
}) {
  const rows = filterPackages(packages, filters);
  return (
    <section
      aria-labelledby="package-list-title"
      className="overflow-hidden rounded-xl border bg-card shadow-card"
    >
      <div className="flex flex-col gap-3 border-b px-4 py-3.5 md:px-5 lg:flex-row lg:items-center">
        <div className="lg:mr-auto">
          <h3 id="package-list-title" className="text-base font-semibold">
            Paket
          </h3>
          <p className="text-xs text-muted-foreground tabular" aria-live="polite">
            {rows.length} paket · komisi paket {PACKAGE_COMMISSION}% dari harga paket
          </p>
        </div>
        <ListToolbar filters={filters} onFilters={onFilters} label="Cari paket" />
      </div>

      {!rows.length ? (
        <p className="px-6 py-12 text-center text-muted-foreground">
          {filters.query.trim() ? "Paket tidak ditemukan. Coba kata lain." : "Belum ada paket."}
        </p>
      ) : (
        <ul className="grid gap-4 p-4 sm:grid-cols-2 md:p-5 xl:grid-cols-3">
          {rows.map((pack) => {
            const names = pack.items.map((item) => item.treatment.title);
            const extra = names.length - VISIBLE_ITEMS;
            return (
              <li
                key={pack.id}
                className={cn(
                  "flex flex-col gap-3 rounded-xl border p-4",
                  pack.active ? "bg-card shadow-xs" : "bg-muted/30",
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h4
                      className={cn(
                        "leading-snug font-semibold",
                        !pack.active && "text-muted-foreground",
                      )}
                    >
                      {pack.title}
                    </h4>
                    {pack.categoryId && (
                      <p className="text-xs text-muted-foreground">
                        {categoryTitle(categories, pack.categoryId)}
                      </p>
                    )}
                  </div>
                  {pack.active ? (
                    <Badge variant="success">Aktif</Badge>
                  ) : (
                    <Badge variant="secondary">Nonaktif</Badge>
                  )}
                </div>
                <div>
                  <p className="text-xl leading-tight font-bold tracking-tight tabular">
                    {formatRupiah(pack.price)}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground tabular">
                    Komisi {PACKAGE_COMMISSION}% ·{" "}
                    {formatRupiah(Math.round((pack.price * PACKAGE_COMMISSION) / 100))} per paket
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-muted-foreground">
                    Isi paket ({names.length})
                  </p>
                  {names.length ? (
                    <ul className="mt-1.5 flex flex-wrap gap-1.5">
                      {names.slice(0, VISIBLE_ITEMS).map((name) => (
                        <li
                          key={name}
                          className="max-w-full truncate rounded-md bg-muted px-2 py-1 text-xs"
                        >
                          {name}
                        </li>
                      ))}
                      {extra > 0 && (
                        <li className="rounded-md px-2 py-1 text-xs text-muted-foreground">
                          +{extra} lainnya
                        </li>
                      )}
                    </ul>
                  ) : (
                    <Badge variant="warning" className="mt-1.5">
                      Belum diisi
                    </Badge>
                  )}
                </div>
                <div className="mt-auto flex gap-2 pt-1">
                  <Button variant="outline" className="flex-1" onClick={() => onEdit(pack)}>
                    <Pencil />
                    Edit
                  </Button>
                  <Button
                    variant="ghost"
                    disabled={busyId === pack.id}
                    onClick={() => onToggle(pack)}
                    className={pack.active ? "text-muted-foreground" : "text-primary"}
                  >
                    {pack.active ? <CircleOff /> : <CircleCheck />}
                    {pack.active ? "Nonaktifkan" : "Aktifkan"}
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
