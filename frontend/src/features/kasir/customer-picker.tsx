import { useEffect, useState } from "react";
import { ChevronsUpDown, LoaderCircle, Search, User, UserPlus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { UserAvatar } from "@/components/user-avatar";
import { errorMessage } from "@/lib/errors";
import { formatDate, maskPhone } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Customer } from "@/types/api";
import { isGeneralCustomer as isGeneral, searchCustomers } from "./api";

function customerMeta(customer: Customer) {
  if (isGeneral(customer)) return "Tanpa data member";
  const visits = `${customer.totalVisitCount} kunjungan`;
  return customer.totalVisitCount > 0
    ? `${maskPhone(customer.phoneNumber)} · ${visits} · terakhir ${formatDate(customer.lastVisitDate)}`
    : `${maskPhone(customer.phoneNumber)} · belum pernah berkunjung`;
}

type SearchState =
  | { status: "idle" | "loading" }
  | { status: "error"; message: string }
  | { status: "success"; results: Customer[] };

export function CustomerPicker({
  value,
  onChange,
  onCreateNew,
  invalid,
  className,
}: {
  value: Customer | null;
  onChange: (customer: Customer) => void;
  /** Buka form tambah member (nama/no. HP dari pencarian tidak dibawa). */
  onCreateNew?: () => void;
  invalid?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState<SearchState>({ status: "idle" });

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setSearch({ status: "loading" });
      searchCustomers(query.trim(), controller.signal).then(
        (results) => setSearch({ status: "success", results }),
        (error: unknown) => {
          if (!controller.signal.aborted)
            setSearch({ status: "error", message: errorMessage(error) });
        },
      );
    }, 250);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [open, query]);

  function choose(customer: Customer) {
    onChange(customer);
    setOpen(false);
    setQuery("");
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={value ? `Pelanggan: ${value.name}. Ganti pelanggan` : "Pilih pelanggan"}
          aria-invalid={invalid || undefined}
          className={cn(
            "flex min-h-14 w-full items-center gap-3 rounded-xl border bg-card px-3 py-2 text-left shadow-xs transition-colors duration-150 hover:bg-muted/50 aria-invalid:border-destructive",
            className,
          )}
        >
          {value ? (
            <>
              {isGeneral(value) ? (
                <span
                  aria-hidden
                  className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground"
                >
                  <User className="size-4" />
                </span>
              ) : (
                <UserAvatar name={value.name} />
              )}
              <span className="min-w-0 flex-1 leading-tight">
                <span className="flex items-center gap-2">
                  <span className="truncate font-semibold">{value.name}</span>
                  {!isGeneral(value) && (
                    <Badge variant="success" className="shrink-0">
                      Member
                    </Badge>
                  )}
                </span>
                <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                  {customerMeta(value)}
                </span>
              </span>
            </>
          ) : (
            <>
              <Search className="size-5 text-muted-foreground" aria-hidden />
              <span className="flex-1 text-muted-foreground">Cari pelanggan (nama / no. HP)…</span>
            </>
          )}
          <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-(--radix-popover-trigger-width) min-w-72 p-0">
        <Command shouldFilter={false}>
          <CommandInput
            placeholder="Cari nama atau no. HP…"
            value={query}
            onValueChange={setQuery}
          />
          <CommandList>
            {search.status === "loading" && (
              <div
                role="status"
                className="flex items-center gap-2 px-3 py-6 text-sm text-muted-foreground"
              >
                <LoaderCircle className="size-4 animate-spin" aria-hidden /> Mencari pelanggan…
              </div>
            )}
            {search.status === "error" && (
              <p role="alert" className="px-3 py-6 text-sm text-destructive">
                {search.message}
              </p>
            )}
            {search.status === "success" && (
              <>
                <CommandEmpty>Pelanggan tidak ditemukan.</CommandEmpty>
                <CommandGroup>
                  {search.results.map((customer) => (
                    <CommandItem
                      key={customer.id}
                      value={customer.id}
                      onSelect={() => choose(customer)}
                      className="gap-3 py-2"
                    >
                      <UserAvatar name={customer.name} size="sm" />
                      <span className="min-w-0 leading-tight">
                        <span className="block truncate font-medium">{customer.name}</span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {customerMeta(customer)}
                        </span>
                      </span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              </>
            )}
          </CommandList>
          {onCreateNew && (
            <div className="border-t p-1">
              <button
                type="button"
                className="flex h-10 w-full items-center gap-2 rounded-md px-2 text-sm font-medium text-primary hover:bg-muted"
                onClick={() => {
                  setOpen(false);
                  onCreateNew();
                }}
              >
                <UserPlus className="size-4" aria-hidden />
                Tambah member baru
              </button>
            </div>
          )}
        </Command>
      </PopoverContent>
    </Popover>
  );
}
