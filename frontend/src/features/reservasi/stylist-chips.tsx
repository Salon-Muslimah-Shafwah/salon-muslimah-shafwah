import type { Id } from "@/types/api";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

const BEBAS = "__bebas";

/** Pilihan stylist untuk kasir; "" = bebas. */
export function StylistChips({
  staff,
  value,
  onChange,
}: {
  staff: { id: Id; name: string }[];
  value: Id | "";
  onChange: (id: Id | "") => void;
}) {
  return (
    <fieldset className="min-w-0 space-y-2">
      <legend className="mb-2 text-sm font-medium">Stylist</legend>
      <ToggleGroup
        type="single"
        variant="outline"
        spacing={2}
        className="flex-wrap"
        value={value || BEBAS}
        onValueChange={(next) => next && onChange(next === BEBAS ? "" : next)}
      >
        {[{ id: BEBAS, name: "Bebas" }, ...staff].map((item) => (
          <ToggleGroupItem key={item.id} value={item.id} className="data-[state=on]:border-primary">
            {item.name}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </fieldset>
  );
}
