import { Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { MoneyInput } from "@/features/kasir/money-input";
import { formatRupiah } from "@/lib/format";
import { DENOMINATIONS, denominationTotal } from "./closing";

const short = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 });

/** Hitung uang per pecahan: jumlah lembar × nominal, ditambah total koin. */
export function DenominationCounter({
  counts,
  coins,
  onChange,
}: {
  counts: Record<string, number>;
  coins: number | null;
  onChange: (counts: Record<string, number>, coins: number | null) => void;
}) {
  const set = (value: number, count: number) =>
    onChange({ ...counts, [value]: Math.max(0, Math.min(9999, count)) }, coins);
  return (
    <div className="space-y-2">
      <ul className="divide-y rounded-lg border">
        {DENOMINATIONS.map((value) => {
          const count = counts[value] ?? 0;
          const label = short.format(value);
          return (
            <li key={value} className="flex items-center gap-2 px-3 py-1.5">
              <span className="w-16 shrink-0 font-medium tabular">{label}</span>
              <span className="hidden text-muted-foreground sm:inline" aria-hidden>
                ×
              </span>
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label={`Kurangi lembar ${label}`}
                  disabled={!count}
                  onClick={() => set(value, count - 1)}
                >
                  <Minus />
                </Button>
                <input
                  type="text"
                  inputMode="numeric"
                  aria-label={`Jumlah lembar ${label}`}
                  className="h-11 w-12 rounded-md border bg-background text-center tabular md:h-10"
                  value={count || ""}
                  placeholder="0"
                  onChange={(event) => set(value, Number(event.target.value.replace(/\D/g, "")))}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label={`Tambah lembar ${label}`}
                  onClick={() => set(value, count + 1)}
                >
                  <Plus />
                </Button>
              </div>
              <span className="ml-auto hidden text-right text-sm text-muted-foreground tabular sm:inline">
                {count ? formatRupiah(value * count) : "–"}
              </span>
            </li>
          );
        })}
        <li className="flex items-center gap-3 px-3 py-2">
          <Label htmlFor="tk-coins" className="w-16 shrink-0">
            Koin
          </Label>
          <div className="min-w-0 flex-1">
            <MoneyInput
              id="tk-coins"
              value={coins}
              onValueChange={(next) => onChange(counts, next)}
              placeholder="0"
            />
          </div>
        </li>
      </ul>
      <p className="flex justify-between text-sm">
        <span className="text-muted-foreground">Jumlah pecahan</span>
        <span className="font-semibold tabular">
          {formatRupiah(denominationTotal(counts, coins))}
        </span>
      </p>
    </div>
  );
}
