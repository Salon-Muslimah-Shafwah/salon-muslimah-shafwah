import type { Catalog, Id, VoucherTemplate } from "@/types/api";

/**
 * Menu yang tidak ikut diskon voucher ulang tahun. Di API, `appliesToAll: true` berarti semua menu
 * kecuali yang tercantum di `treatmentIds`/`packageIds`. Kunci "SINGLE:17" / "PACKAGE:3" dipakai
 * karena menu satuan dan paket punya urutan ID sendiri-sendiri.
 */
export interface MenuOption {
  key: string;
  title: string;
}

const treatmentKey = (id: Id) => `SINGLE:${id}`;
const packageKey = (id: Id) => `PACKAGE:${id}`;

/** Menu yang dikecualikan sekarang. Template baru: smoothing (aturan Owner 2026-12-14). */
export function excludedKeys(catalog: Catalog, template: VoucherTemplate | null): string[] {
  if (!template)
    return catalog.treatments
      .filter((item) => item.active && /smoothing/i.test(item.title))
      .map((item) => treatmentKey(item.id));
  if (!template.appliesToAll) return [];
  return [
    ...template.treatments.map((item) => treatmentKey(item.treatmentId)),
    ...template.packages.map((item) => packageKey(item.treatmentPackageId)),
  ];
}

/** Pilihan menu: yang aktif, ditambah yang sudah dikecualikan walau kini nonaktif. */
export function excludableMenu(catalog: Catalog, template: VoucherTemplate | null): MenuOption[] {
  const excluded = new Set(excludedKeys(catalog, template));
  return [
    ...catalog.treatments.map((item) => ({ ...item, key: treatmentKey(item.id) })),
    ...catalog.packages.map((item) => ({ ...item, key: packageKey(item.id) })),
  ]
    .filter((item) => item.active || excluded.has(item.key))
    .map(({ key, title }) => ({ key, title }))
    .sort((a, b) => a.title.localeCompare(b.title, "id"));
}

export function excludedIds(keys: string[]): { treatmentIds: Id[]; packageIds: Id[] } {
  const ids = (prefix: string) =>
    keys.filter((key) => key.startsWith(prefix)).map((key) => key.slice(prefix.length));
  return { treatmentIds: ids("SINGLE:"), packageIds: ids("PACKAGE:") };
}
