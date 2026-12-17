import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import type { Id, Staff } from "@/types/api";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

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
    <ToggleGroup
      type="single"
      variant="outline"
      spacing={2}
      className="w-full flex-wrap"
      value={value ?? ""}
      onValueChange={(next) => onChange(next || null)}
    >
      {staff.map((member) => (
        <ToggleGroupItem
          key={member.id}
          value={member.id}
          className="h-11 px-4 md:h-11 data-[state=on]:border-primary"
        >
          {member.name}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
