import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Category, Id } from "@/types/api";

/** Radix Select tidak menerima nilai kosong, jadi "Tanpa kategori" memakai penanda sendiri. */
const NONE = "none";

export function CategorySelect({
  id,
  categories,
  value,
  onChange,
}: {
  id: string;
  categories: Category[];
  value: Id | "";
  onChange: (value: Id | "") => void;
}) {
  return (
    <Select value={value || NONE} onValueChange={(next) => onChange(next === NONE ? "" : next)}>
      <SelectTrigger
        id={id}
        className="w-full bg-card data-[size=default]:h-11 md:data-[size=default]:h-10"
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent position="popper">
        <SelectItem value={NONE} className="min-h-10 text-muted-foreground">
          Tanpa kategori
        </SelectItem>
        {categories.map((category) => (
          <SelectItem key={category.id} value={category.id} className="min-h-10">
            {category.title}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
