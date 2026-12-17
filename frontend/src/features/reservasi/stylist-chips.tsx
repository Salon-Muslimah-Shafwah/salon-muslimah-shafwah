import { cn } from "@/lib/utils";
import type { Id } from "@/types/api";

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
      <div className="flex flex-wrap gap-2">
        {[{ id: "", name: "Bebas" }, ...staff].map((item) => (
          <button
            key={item.id || "bebas"}
            type="button"
            aria-pressed={value === item.id}
            onClick={() => onChange(item.id)}
            className={cn(
              "inline-flex h-11 items-center rounded-md border px-3.5 text-sm font-medium transition-colors md:h-10",
              value === item.id
                ? "border-primary bg-primary-soft text-primary"
                : "bg-card hover:bg-muted",
            )}
          >
            {item.name}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
