import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import type { Id, Staff } from "@/types/api";

interface StaffSelectProps {
  staff: Staff[];
  value: Id | null;
  onChange: (value: Id) => void;
  invalid?: boolean;
  label: string;
  className?: string;
}

export function StaffSelect({
  staff,
  value,
  onChange,
  invalid,
  label,
  className,
}: StaffSelectProps) {
  return (
    <Select value={value ?? ""} onValueChange={onChange}>
      <SelectTrigger
        aria-label={label}
        aria-invalid={invalid || undefined}
        className={cn("h-10 w-full bg-card data-placeholder:text-muted-foreground", className)}
      >
        <SelectValue placeholder="Pilih stylist" />
      </SelectTrigger>
      <SelectContent position="popper">
        {staff.map((member) => (
          <SelectItem key={member.id} value={member.id} className="min-h-10">
            {member.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** Chip stylist besar untuk dialog/sheet di layar sentuh. Tap lagi untuk membatalkan. */
export function StaffChips({
  staff,
  value,
  onChange,
}: {
  staff: Staff[];
  value: Id | null;
  onChange: (value: Id | null) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {staff.map((member) => {
        const selected = member.id === value;
        return (
          <button
            key={member.id}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(selected ? null : member.id)}
            className={cn(
              "h-11 rounded-md border px-4 text-sm font-medium transition-colors duration-150",
              selected
                ? "border-primary bg-primary-soft text-primary"
                : "bg-card hover:border-foreground/30",
            )}
          >
            {member.name}
          </button>
        );
      })}
    </div>
  );
}
