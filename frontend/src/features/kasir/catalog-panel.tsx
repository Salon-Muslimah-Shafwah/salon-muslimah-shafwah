import { useEffect, useMemo, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { Category } from "@/types/api";
import { MenuTile } from "./menu-tile";
import { PACKAGE_GROUP, type MenuItem } from "./pricing";

const ALL = "semua";
const groupColors = ["var(--chart-1)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];

function shortTitle(title: string) {
  return title.replace(/^Perawatan\s+/i, "");
}

export function CatalogPanel({
  menu,
  categories,
  counts,
  onSelect,
}: {
  menu: MenuItem[];
  categories: Category[];
  counts: Map<string, number>;
  onSelect: (item: MenuItem) => void;
}) {
  const [group, setGroup] = useState(ALL);
  const [query, setQuery] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);

  const groups = useMemo(() => {
    const sizes = new Map<string, number>();
    for (const item of menu) sizes.set(item.group, (sizes.get(item.group) ?? 0) + 1);
    const used = new Set(sizes.keys());
    const list = categories
      .filter((category) => used.has(category.id))
      .sort((a, b) => (sizes.get(b.id) ?? 0) - (sizes.get(a.id) ?? 0))
      .map((category, index) => ({
        id: category.id,
        label: shortTitle(category.title),
        color: groupColors[index % groupColors.length],
      }));
    if (used.has(PACKAGE_GROUP))
      list.push({ id: PACKAGE_GROUP, label: "Paket", color: "var(--brand-pink)" });
    return list;
  }, [menu, categories]);
  const colorOf = useMemo(
    () => new Map(groups.map((item) => [item.id, item.color] as const)),
    [groups],
  );

  const term = query.trim().toLowerCase();
  // Pencarian mencakup semua kategori supaya kasir tidak perlu pindah tab dulu.
  const visible = menu.filter((item) =>
    term ? item.title.toLowerCase().includes(term) : group === ALL || item.group === group,
  );

  // Pintasan "/" untuk fokus ke pencarian menu (desktop).
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const typing = target?.closest(
        "input, textarea, select, [contenteditable=true], [role=dialog]",
      );
      if (event.key === "/" && !typing) {
        event.preventDefault();
        searchRef.current?.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <section aria-label="Katalog menu" className="flex min-w-0 flex-1 flex-col lg:min-h-0">
      <div className="sticky top-0 z-10 space-y-3 bg-background px-4 pt-4 pb-3 md:px-6">
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            ref={searchRef}
            type="search"
            placeholder="Cari menu…"
            aria-label="Cari menu"
            className="pr-10 pl-9 [&::-webkit-search-cancel-button]:hidden"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          {query ? (
            <Button
              variant="ghost"
              size="icon-sm"
              className="absolute top-1/2 right-1.5 -translate-y-1/2"
              onClick={() => setQuery("")}
              aria-label="Hapus pencarian"
            >
              <X />
            </Button>
          ) : (
            <kbd className="pointer-events-none absolute top-1/2 right-3 hidden -translate-y-1/2 rounded border bg-muted px-1.5 text-xs text-muted-foreground lg:block">
              /
            </kbd>
          )}
        </div>
        <div
          role="group"
          aria-label="Kategori menu"
          className={cn(
            "-mx-4 flex gap-2 overflow-x-auto px-4 scrollbar-none md:-mx-6 md:px-6",
            term && "opacity-50",
          )}
        >
          {[{ id: ALL, label: "Semua", color: "" }, ...groups].map((chip) => {
            const selected = !term && chip.id === group;
            return (
              <button
                key={chip.id}
                type="button"
                aria-pressed={selected}
                onClick={() => {
                  setGroup(chip.id);
                  setQuery("");
                }}
                className={cn(
                  "flex h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-medium whitespace-nowrap transition-colors",
                  selected
                    ? "border-primary/30 bg-primary-soft text-primary"
                    : "bg-card hover:border-primary/40",
                )}
              >
                {chip.color && (
                  <span
                    aria-hidden
                    className="size-2 rounded-full"
                    style={{ background: chip.color }}
                  />
                )}
                {chip.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="px-4 pb-6 md:px-6 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
        {visible.length ? (
          <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4">
            {visible.map((item) => (
              <li key={item.key} className="grid">
                <MenuTile
                  item={item}
                  color={colorOf.get(item.group) ?? "var(--muted-foreground)"}
                  count={counts.get(item.key) ?? 0}
                  onSelect={onSelect}
                />
              </li>
            ))}
          </ul>
        ) : (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed bg-card px-6 py-12 text-center">
            <Search className="size-8 text-muted-foreground" aria-hidden />
            {term ? (
              <>
                <p className="text-muted-foreground">Menu “{query.trim()}” tidak ditemukan.</p>
                <Button variant="outline" onClick={() => setQuery("")}>
                  Hapus pencarian
                </Button>
              </>
            ) : (
              <p className="text-muted-foreground">Belum ada menu aktif di katalog.</p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
