import { ChevronRight, CircleCheck, CircleOff, FolderPlus, Pencil, Search, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { Category, Id, Treatment } from "@/types/api";
import {
  ALL_CATEGORIES,
  categoryCounts,
  categoryTitle,
  commissionLabel,
  filterTreatments,
  priceDetail,
  priceSummary,
  PRICE_TYPE_LABEL,
  UNCATEGORIZED,
} from "./catalog";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card } from "@/components/ui/card";

export interface ListFilters {
  query: string;
  showInactive: boolean;
}

/** Kotak cari + centang "tampilkan nonaktif", dipakai di tab menu dan paket. */
export function ListToolbar({
  filters,
  onFilters,
  label,
}: {
  filters: ListFilters;
  onFilters: (filters: ListFilters) => void;
  label: string;
}) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
      <div className="relative sm:w-64">
        <Search
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <Input
          type="search"
          aria-label={label}
          placeholder="Cari nama…"
          className="pr-10 pl-9 [&::-webkit-search-cancel-button]:hidden"
          value={filters.query}
          onChange={(event) => onFilters({ ...filters, query: event.target.value })}
        />
        {filters.query && (
          <Button
            variant="ghost"
            size="icon-sm"
            className="absolute top-1/2 right-1.5 -translate-y-1/2"
            aria-label="Hapus pencarian"
            onClick={() => onFilters({ ...filters, query: "" })}
          >
            <X />
          </Button>
        )}
      </div>
      <label className="flex h-11 cursor-pointer items-center gap-2 text-sm whitespace-nowrap md:h-10">
        <Checkbox
          checked={filters.showInactive}
          onCheckedChange={(checked) => onFilters({ ...filters, showInactive: checked === true })}
        />
        Tampilkan nonaktif
      </label>
    </div>
  );
}

function CommissionCell({ value }: { value: number | null }) {
  return value === null ? (
    <Badge variant="warning">Belum diisi</Badge>
  ) : (
    <span className="tabular">{commissionLabel(value)}</span>
  );
}

/** Tab "Menu satuan": daftar kategori di kiri (xl) atau chip (di bawah xl), lalu tabel menu. */
export function ServiceList({
  treatments,
  categories,
  category,
  onCategory,
  filters,
  onFilters,
  busyId,
  onEdit,
  onToggle,
  onAddCategory,
  onEditCategory,
}: {
  treatments: Treatment[];
  categories: Category[];
  category: string;
  onCategory: (key: string) => void;
  filters: ListFilters;
  onFilters: (filters: ListFilters) => void;
  busyId: Id | null;
  onEdit: (treatment: Treatment) => void;
  onToggle: (treatment: Treatment) => void;
  onAddCategory: () => void;
  onEditCategory: (category: Category) => void;
}) {
  const counts = categoryCounts(treatments, filters.showInactive);
  const rows = filterTreatments(treatments, { category, ...filters });
  const current = categories.find((item) => item.id === category) ?? null;
  const heading =
    category === ALL_CATEGORIES
      ? "Semua menu"
      : category === UNCATEGORIZED
        ? "Tanpa kategori"
        : (current?.title ?? "Semua menu");
  const showCategory = category === ALL_CATEGORIES;
  const entries = [
    { key: ALL_CATEGORIES, title: "Semua menu" },
    ...categories.map((item) => ({ key: item.id, title: item.title })),
    ...(counts.get(UNCATEGORIZED) ? [{ key: UNCATEGORIZED, title: "Tanpa kategori" }] : []),
  ];

  return (
    <div className="grid gap-4 xl:grid-cols-[16rem_minmax(0,1fr)] xl:items-start xl:gap-5">
      <nav
        aria-label="Kategori menu"
        className="hidden flex-col rounded-xl border bg-card shadow-xs xl:flex"
      >
        <div className="flex items-center justify-between gap-2 border-b py-2.5 pr-2 pl-4">
          <h3 className="text-sm font-semibold">Kategori</h3>
          <Button
            variant="ghost"
            className="px-3"
            aria-label="Tambah kategori"
            onClick={onAddCategory}
          >
            <FolderPlus />
            Tambah
          </Button>
        </div>
        <ul className="space-y-0.5 p-2">
          {entries.map((entry) => {
            const selected = entry.key === category;
            return (
              <li key={entry.key}>
                <button
                  type="button"
                  aria-current={selected || undefined}
                  onClick={() => onCategory(entry.key)}
                  className={cn(
                    "flex min-h-10 w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm transition-colors duration-150",
                    selected
                      ? "bg-accent font-semibold text-primary"
                      : "text-foreground hover:bg-muted",
                  )}
                >
                  <span className="min-w-0 flex-1 leading-snug">{entry.title}</span>
                  <span
                    className={cn(
                      "shrink-0 text-xs tabular",
                      selected ? "text-primary" : "text-muted-foreground",
                    )}
                  >
                    {counts.get(entry.key) ?? 0}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="flex min-w-0 items-center gap-2 xl:hidden">
        <Tabs value={category} onValueChange={onCategory} className="min-w-0 flex-1">
          <TabsList
            aria-label="Kategori menu"
            className="max-w-full justify-start overflow-x-auto scrollbar-none"
          >
            {entries.map((entry) => (
              <TabsTrigger key={entry.key} value={entry.key} className="flex-none">
                {entry.title}
                <span className="text-xs tabular text-muted-foreground">
                  {counts.get(entry.key) ?? 0}
                </span>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <Button
          variant="outline"
          size="icon"
          className="lg:size-10"
          aria-label="Tambah kategori"
          title="Tambah kategori"
          onClick={onAddCategory}
        >
          <FolderPlus />
        </Button>
      </div>

      <Card
        role="region"
        aria-labelledby="menu-list-title"
        className="py-0 gap-0 min-w-0 overflow-hidden shadow-xs"
      >
        <div className="flex flex-col gap-3 border-b px-4 py-3.5 md:px-5 lg:flex-row lg:items-center">
          <div className="flex min-w-0 items-center gap-2 lg:mr-auto">
            <div className="min-w-0">
              <h3 id="menu-list-title" className="truncate text-base font-semibold">
                {heading}
              </h3>
              <p className="text-xs text-muted-foreground tabular" aria-live="polite">
                {rows.length} menu
                {filters.query.trim() ? ` cocok dengan "${filters.query.trim()}"` : ""}
              </p>
            </div>
            {current && (
              <Button
                variant="ghost"
                size="icon"
                className="shrink-0"
                aria-label={`Ubah kategori ${current.title}`}
                title="Ubah kategori"
                onClick={() => onEditCategory(current)}
              >
                <Pencil />
              </Button>
            )}
          </div>
          <ListToolbar filters={filters} onFilters={onFilters} label="Cari menu" />
        </div>

        {!rows.length ? (
          <p className="px-6 py-12 text-center text-muted-foreground">
            {filters.query.trim()
              ? "Menu tidak ditemukan. Coba kata lain."
              : "Belum ada menu di kategori ini."}
          </p>
        ) : (
          <>
            <Table className="hidden w-full text-sm md:table [&_td]:whitespace-normal">
              <TableHeader className="border-b text-left text-muted-foreground">
                <TableRow>
                  <TableHead className="px-4 py-3 font-medium md:pl-5">Nama menu</TableHead>
                  <TableHead className="hidden px-4 py-3 font-medium lg:table-cell">
                    Jenis harga
                  </TableHead>
                  <TableHead className="px-4 py-3 font-medium">Harga</TableHead>
                  <TableHead className="px-4 py-3 font-medium">Komisi</TableHead>
                  <TableHead className="px-4 py-3 text-right font-medium md:pr-5">
                    <span className="sr-only">Aksi</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((treatment) => {
                  const detail = priceDetail(treatment);
                  return (
                    <TableRow key={treatment.id} className={cn(!treatment.active && "bg-muted/30")}>
                      <TableCell className="px-4 py-3 md:pl-5">
                        <span
                          className={cn(
                            "block font-semibold",
                            !treatment.active && "text-muted-foreground",
                          )}
                        >
                          {treatment.title}
                        </span>
                        <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                          {showCategory && (
                            <span>{categoryTitle(categories, treatment.categoryId)}</span>
                          )}
                          <span className="lg:hidden">
                            {treatment.priceType ? PRICE_TYPE_LABEL[treatment.priceType] : "—"}
                          </span>
                          {!treatment.active && <Badge variant="secondary">Nonaktif</Badge>}
                        </span>
                      </TableCell>
                      <TableCell className="hidden px-4 py-3 text-muted-foreground lg:table-cell">
                        {treatment.priceType ? PRICE_TYPE_LABEL[treatment.priceType] : "—"}
                      </TableCell>
                      <TableCell className="px-4 py-3">
                        <span className="block font-medium whitespace-nowrap tabular">
                          {priceSummary(treatment)}
                        </span>
                        {detail && (
                          <span className="block text-xs text-muted-foreground">{detail}</span>
                        )}
                      </TableCell>
                      <TableCell className="px-4 py-3">
                        <CommissionCell value={treatment.staffCommissionValue} />
                      </TableCell>
                      <TableCell className="px-4 py-2 md:pr-5">
                        <span className="flex justify-end gap-1.5">
                          <Button variant="outline" onClick={() => onEdit(treatment)}>
                            <Pencil />
                            Edit
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            disabled={busyId === treatment.id}
                            aria-label={`${treatment.active ? "Nonaktifkan" : "Aktifkan"} ${treatment.title}`}
                            title={treatment.active ? "Nonaktifkan" : "Aktifkan"}
                            onClick={() => onToggle(treatment)}
                            className={treatment.active ? "text-muted-foreground" : "text-primary"}
                          >
                            {treatment.active ? <CircleOff /> : <CircleCheck />}
                          </Button>
                        </span>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>

            <ul className="divide-y md:hidden">
              {rows.map((treatment) => (
                <li key={treatment.id}>
                  <button
                    type="button"
                    onClick={() => onEdit(treatment)}
                    className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors active:bg-muted"
                  >
                    <span className="min-w-0 flex-1 leading-tight">
                      <span className="flex flex-wrap items-center gap-2">
                        <span
                          className={cn(
                            "font-semibold",
                            !treatment.active && "text-muted-foreground",
                          )}
                        >
                          {treatment.title}
                        </span>
                        {!treatment.active && <Badge variant="secondary">Nonaktif</Badge>}
                        {treatment.staffCommissionValue === null && (
                          <Badge variant="warning">Komisi belum diisi</Badge>
                        )}
                      </span>
                      <span className="mt-1 block text-sm tabular">
                        {priceSummary(treatment)}
                        {treatment.staffCommissionValue !== null &&
                          ` · komisi ${commissionLabel(treatment.staffCommissionValue)}`}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {[
                          showCategory ? categoryTitle(categories, treatment.categoryId) : null,
                          treatment.priceType ? PRICE_TYPE_LABEL[treatment.priceType] : null,
                          priceDetail(treatment),
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </span>
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>
    </div>
  );
}
