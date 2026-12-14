import { X } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { MenuOption } from "./excluded";

/** Daftar menu yang tidak ikut diskon: ketuk untuk menghapus, pilih dari daftar untuk menambah. */
export function ExcludedMenu({
  menu,
  value,
  onChange,
}: {
  menu: MenuOption[];
  value: string[];
  onChange: (value: string[]) => void;
}) {
  const chosen = menu.filter((item) => value.includes(item.key));
  const rest = menu.filter((item) => !value.includes(item.key));
  return (
    <div role="group" aria-labelledby="tpl-excluded" className="space-y-2">
      <p id="tpl-excluded" className="text-sm font-medium">
        Menu yang tidak ikut diskon
      </p>
      {chosen.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {chosen.map((item) => (
            <li key={item.key}>
              <button
                type="button"
                aria-label={`Hapus ${item.title} dari daftar`}
                onClick={() => onChange(value.filter((key) => key !== item.key))}
                className="inline-flex min-h-11 items-center gap-2 rounded-md border bg-muted px-3 text-left text-sm font-medium transition-colors duration-150 hover:border-primary/40"
              >
                {item.title}
                <X className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">Semua menu ikut diskon.</p>
      )}
      {/* `value` selalu kosong: daftar ini hanya untuk menambah. */}
      <Select value="" onValueChange={(key) => key && onChange([...value, key])}>
        <SelectTrigger
          aria-label="Tambah menu yang tidak ikut diskon"
          className="w-full bg-card data-placeholder:text-muted-foreground data-[size=default]:h-11"
        >
          <SelectValue placeholder="Tambah menu…" />
        </SelectTrigger>
        <SelectContent position="popper" className="max-h-64">
          {rest.map((item) => (
            <SelectItem key={item.key} value={item.key} className="min-h-10">
              {item.title}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
