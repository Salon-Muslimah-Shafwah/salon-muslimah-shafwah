import { useMemo, useState } from "react";
import { Check, Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { pillGroup, pillItem } from "@/components/ui/segmented";
import { formatPriceRange, formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AppointmentOptions } from "@/types/api";
import { choiceTitle, MAX_CHOICES } from "./appointment";

const PACKAGE_GROUP = "paket";

interface Row {
  key: string;
  title: string;
  group: string;
  price: string;
  hint: string | null;
}

/** "Perawatan Facial Acne" → "Facial Acne" supaya chip kategori muat di HP. */
function shortCategory(title: string) {
  return title.replace(/^Perawatan\s+/i, "");
}

function priceText(prices: number[] | null) {
  if (!prices?.length) return "Harga di kasir";
  return formatPriceRange(Math.min(...prices), Math.max(...prices));
}

/**
 * Pilih layanan reservasi: chip kategori + cari, baris bercentang, dan pilihan terpilih sebagai
 * chip yang bisa dilepas. Dipakai formulir publik dan form "Catat Reservasi" kasir.
 */
export function ServicePicker({
  options,
  value,
  onChange,
  invalid,
  errorId,
}: {
  options: Pick<AppointmentOptions, "categories" | "treatments" | "packages">;
  value: string[];
  onChange: (keys: string[]) => void;
  invalid?: boolean;
  errorId?: string;
}) {
  const groups = useMemo(
    () => [
      ...options.categories.map((category) => ({
        key: category.id,
        title: shortCategory(category.title),
      })),
      ...(options.packages.length ? [{ key: PACKAGE_GROUP, title: "Paket" }] : []),
    ],
    [options],
  );
  const rows = useMemo<Row[]>(
    () => [
      ...options.treatments.map((treatment) => ({
        key: `t-${treatment.id}`,
        title: treatment.title,
        group: treatment.categoryId ?? "",
        price: priceText(treatment.prices),
        hint: null,
      })),
      ...options.packages.map((pack) => ({
        key: `p-${pack.id}`,
        title: pack.title,
        group: PACKAGE_GROUP,
        price: formatRupiah(pack.price),
        hint: pack.contents.length ? `Isi: ${pack.contents.join(", ")}` : null,
      })),
    ],
    [options],
  );
  // Dibuka di kategori layanan yang sudah terpilih (mis. dari tautan beranda).
  const [group, setGroup] = useState(
    () => rows.find((row) => row.key === value[0])?.group ?? groups[0]?.key ?? PACKAGE_GROUP,
  );
  const [query, setQuery] = useState("");
  const term = query.trim().toLowerCase();
  const visible = term
    ? rows.filter((row) => row.title.toLowerCase().includes(term))
    : rows.filter((row) => row.group === group);
  const selected = new Set(value);
  const full = value.length >= MAX_CHOICES;
  const groupTitle = (key: string) => groups.find((item) => item.key === key)?.title;

  function toggle(key: string, checked: boolean) {
    onChange(checked ? [...value, key] : value.filter((item) => item !== key));
  }

  return (
    <div className="@container space-y-3">
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Layanan dipilih">
          {value.map((key) => {
            const title = choiceTitle(key, options) ?? "Layanan";
            return (
              <li key={key}>
                <button
                  type="button"
                  onClick={() => toggle(key, false)}
                  className="inline-flex h-11 max-w-full items-center gap-1.5 rounded-full bg-primary-soft pr-2.5 pl-3.5 text-sm font-medium text-primary transition-colors hover:bg-primary/15 md:h-9"
                  aria-label={`Lepas ${title}`}
                >
                  <span className="truncate">{title}</span>
                  <X className="size-4 shrink-0" aria-hidden />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <div className="relative">
        <Search
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <Input
          type="search"
          aria-label="Cari layanan"
          placeholder="Cari layanan, mis. creambath…"
          className="pl-9"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>

      {!term && groups.length > 1 && (
        <div className={pillGroup} role="group" aria-label="Kategori layanan">
          {groups.map((item) => (
            <button
              key={item.key}
              type="button"
              aria-pressed={group === item.key}
              className={pillItem(group === item.key)}
              onClick={() => setGroup(item.key)}
            >
              {item.title}
            </button>
          ))}
        </div>
      )}

      <ul
        className={cn(
          // Dua kolom bila wadahnya lebar (formulir publik di laptop); garisnya dari celah 1px.
          "grid gap-px overflow-hidden rounded-xl border bg-border @lg:grid-cols-2",
          invalid && "border-destructive",
        )}
        aria-describedby={invalid ? errorId : undefined}
      >
        {visible.map((row) => {
          const checked = selected.has(row.key);
          return (
            <li key={row.key} className="bg-card @lg:odd:last:col-span-2">
              <label
                className={cn(
                  "flex h-full min-h-14 cursor-pointer items-center gap-3 px-3.5 py-2.5 transition-colors",
                  checked ? "bg-primary-soft" : "hover:bg-muted/50",
                  !checked && full && "cursor-not-allowed opacity-60",
                )}
              >
                <input
                  type="checkbox"
                  className="peer sr-only"
                  checked={checked}
                  disabled={!checked && full}
                  onChange={(event) => toggle(row.key, event.target.checked)}
                />
                <span
                  aria-hidden
                  className={cn(
                    "flex size-5 shrink-0 items-center justify-center rounded-[5px] border-2 transition-colors peer-focus-visible:ring-3 peer-focus-visible:ring-ring/50",
                    checked ? "border-primary bg-primary text-primary-foreground" : "border-input",
                  )}
                >
                  {checked && <Check className="size-3.5" strokeWidth={3} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm leading-snug font-medium">{row.title}</span>
                  {(row.hint || term) && (
                    <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                      {term ? (groupTitle(row.group) ?? "") : ""}
                      {term && row.hint ? " · " : ""}
                      {row.hint}
                    </span>
                  )}
                  <span className="mt-0.5 hidden text-sm text-muted-foreground tabular @lg:block">
                    {row.price}
                  </span>
                </span>
                <span className="shrink-0 text-sm font-semibold tabular @lg:hidden">
                  {row.price}
                </span>
              </label>
            </li>
          );
        })}
        {!visible.length && (
          <li className="col-span-full bg-card px-4 py-8 text-center text-sm text-muted-foreground">
            Layanan tidak ditemukan. Coba kata lain.
          </li>
        )}
      </ul>
      {full && (
        <p className="text-xs text-muted-foreground">
          Maksimal {MAX_CHOICES} layanan per reservasi.
        </p>
      )}
    </div>
  );
}
