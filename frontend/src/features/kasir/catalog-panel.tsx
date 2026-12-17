import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  Bath,
  Brush,
  Droplets,
  Hand,
  HandHeart,
  Palette,
  Scissors,
  Search,
  X,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { Category } from "@/types/api";
import { menuGroups, menuMatches, menuNote, type GroupIcon } from "./menu-display";
import { MenuTile } from "./menu-tile";
import { PACKAGE_GROUP, type MenuItem } from "./pricing";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Empty } from "@/components/ui/empty";

const ALL = "semua";

function shortTitle(title: string) {
  return title.replace(/^Perawatan\s+/i, "");
}

const groupIcons: Record<GroupIcon, LucideIcon> = {
  scissors: Scissors,
  spa: Droplets,
  palette: Palette,
  massage: HandHeart,
  body: Bath,
  nails: Hand,
  makeup: Brush,
};

function TileGrid({
  items,
  category,
  counts,
  onSelect,
}: {
  items: MenuItem[];
  category: string;
  counts: Map<string, number>;
  onSelect: (item: MenuItem) => void;
}) {
  return (
    <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-[repeat(auto-fill,minmax(10.75rem,1fr))]">
      {items.map((item) => (
        <li key={item.key} className="@container grid">
          <MenuTile
            item={item}
            note={menuNote(item, category)}
            count={counts.get(item.key) ?? 0}
            onSelect={onSelect}
          />
        </li>
      ))}
    </ul>
  );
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
  const headingId = useId();

  const groups = useMemo(() => {
    const sizes = new Map<string, number>();
    for (const item of menu) sizes.set(item.group, (sizes.get(item.group) ?? 0) + 1);
    const used = new Set(sizes.keys());
    const list = categories
      .filter((category) => used.has(category.id))
      .sort((a, b) => (sizes.get(b.id) ?? 0) - (sizes.get(a.id) ?? 0))
      .map((category) => ({ id: category.id, label: shortTitle(category.title) }));
    if (used.has(PACKAGE_GROUP)) list.push({ id: PACKAGE_GROUP, label: "Paket" });
    return list;
  }, [menu, categories]);

  const term = query.trim().toLowerCase();
  const known = new Set(groups.map((g) => g.id));
  // Urutannya sama dengan tab. Menu yang kategorinya tidak dikenal masuk "Lainnya".
  // Pencarian mencakup semua kategori supaya kasir tidak perlu pindah tab dulu.
  const sections = [
    ...groups.map((g) => ({ ...g, items: menu.filter((item) => item.group === g.id) })),
    { id: "lainnya", label: "Lainnya", items: menu.filter((item) => !known.has(item.group)) },
  ]
    .filter((section) => term || group === ALL || section.id === group)
    .map((section) => {
      const items = term
        ? section.items.filter((item) => menuMatches(item, section.label, term))
        : section.items;
      // Hasil pencarian biasanya sedikit, jadi tidak dipecah lagi ke kelompok kecil.
      const parts = term ? [{ label: null, icon: null, items }] : menuGroups(items, section.label);
      return { ...section, items, parts };
    })
    .filter((section) => section.items.length > 0);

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
      <div className="sticky top-0 z-10 space-y-2 bg-background px-4 pt-3 pb-2 md:px-6">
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
            <kbd className="pointer-events-none absolute top-1/2 right-3 hidden -translate-y-1/2 rounded-md bg-muted px-1.5 text-xs text-muted-foreground lg:block">
              /
            </kbd>
          )}
        </div>
        <ToggleGroup
          type="single"
          variant="outline"
          spacing={2}
          aria-label="Kategori menu"
          className={cn(
            "-mx-1 w-auto max-w-[calc(100%+0.5rem)] justify-start overflow-x-auto px-1 py-1 scrollbar-none",
            term && "opacity-50",
          )}
          value={term ? "" : group}
          onValueChange={(value) => {
            if (!value) return;
            setGroup(value);
            setQuery("");
          }}
        >
          {[{ id: ALL, label: "Semua" }, ...groups].map((chip) => (
            <ToggleGroupItem
              key={chip.id}
              value={chip.id}
              className="data-[state=on]:border-primary data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
            >
              {chip.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>

      <div className="px-4 pb-6 md:px-6 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
        {sections.length ? (
          <div className="space-y-8 pt-2">
            {sections.map((section) => (
              <section key={section.id} aria-labelledby={`${headingId}-${section.id}`}>
                <div className="mb-4 flex items-baseline justify-between gap-3 border-b pb-2">
                  <h2
                    id={`${headingId}-${section.id}`}
                    className="text-xl leading-snug font-semibold"
                  >
                    {section.label}
                  </h2>
                  <span className="shrink-0 text-sm text-primary tabular">
                    {section.items.length} menu
                  </span>
                </div>
                <div className="space-y-5">
                  {section.parts.map((part) => {
                    const Icon = part.icon && groupIcons[part.icon];
                    return (
                      <div key={part.label ?? ""}>
                        {part.label && (
                          <h3 className="mb-2 flex items-center gap-2 font-sans text-sm font-semibold">
                            {Icon && <Icon className="size-4 text-primary" aria-hidden />}
                            {part.label}
                          </h3>
                        )}
                        <TileGrid
                          items={part.items}
                          category={section.label}
                          counts={counts}
                          onSelect={onSelect}
                        />
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        ) : (
          <Empty className="gap-3 border border-solid bg-card p-8 shadow-xs md:p-8">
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
          </Empty>
        )}
      </div>
    </section>
  );
}
