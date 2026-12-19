import { Link } from "react-router";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import type { PriceRow } from "./beranda";

/** Daftar layanan dan harga; tiap baris membuka formulir dengan layanan itu sudah dipilih. */
export function PriceRows({ rows }: { rows: PriceRow[] }) {
  return (
    <ul className={cn("grid", rows.length > 6 && "md:grid-cols-2 md:gap-x-10")}>
      {rows.map((row) => (
        <li key={row.key} className="border-b border-[#dce1d5] last:border-b-0">
          <Link
            to={`/janji-temu?layanan=${row.key}`}
            className="group flex min-h-16 items-center gap-3 py-3 hover:text-primary"
          >
            <span className="min-w-0 flex-1">
              <span className="block text-base leading-snug font-medium underline-offset-4 group-hover:underline">
                {row.title}
              </span>
              {row.contents && (
                <span className="mt-0.5 block text-sm text-muted-foreground">{row.contents}</span>
              )}
            </span>
            <span className="shrink-0 text-sm font-medium tabular">{row.price}</span>
            <ArrowRight
              className="size-4 shrink-0 text-muted-foreground transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-foreground"
              aria-hidden
            />
          </Link>
        </li>
      ))}
    </ul>
  );
}
