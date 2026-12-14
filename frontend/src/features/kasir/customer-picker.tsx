import { useEffect, useState } from "react";
import {
  Check,
  ChevronsUpDown,
  LoaderCircle,
  Search,
  User,
  UserPlus,
  UserRoundX,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Command,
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
import { todayJakarta } from "@/features/member/birthday";
import { MembershipBadge } from "@/features/member/membership-badge";
import type { Customer } from "@/types/api";
import { isGeneralCustomer as isGeneral, searchCustomers } from "./api";

function customerMeta(customer: Customer) {
  if (isGeneral(customer)) return "Tamu tanpa data pelanggan";
  const visits = `${customer.totalVisitCount} kunjungan`;
  return customer.totalVisitCount > 0
    ? `${maskPhone(customer.phoneNumber)} · ${visits} · terakhir ${formatDate(customer.lastVisitDate)}`
    : `${maskPhone(customer.phoneNumber)} · belum pernah berkunjung`;
}

type SearchState =
  | { status: "idle" | "loading" }
  | { status: "error"; message: string }
  | { status: "success"; results: Customer[] };

function GeneralIcon({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground",
        className,
      )}
    >
      <User className="size-4" />
    </span>
  );
}

/**
 * Pemilih pelanggan Kasir. "Pelanggan Umum" selalu tersedia di atas daftar, untuk tamu yang
 * tidak mau dicatat datanya; tombol di samping mengembalikannya dengan cepat.
 * Badge status member (Member / n hari lagi / berakhir) hanya untuk pelanggan yang pernah jadi member.
 */
export function CustomerPicker({
  value,
  onChange,
  general,
  onChooseGeneral,
  onCreateNew,
  invalid,
  className,
}: {
  value: Customer | null;
  onChange: (customer: Customer) => void;
  /** Baris Pelanggan Umum: `undefined` selama dimuat, `null` bila belum ada di data. */
  general: Customer | null | undefined;
  /** Pilih Pelanggan Umum; membuat barisnya bila belum ada. */
  onChooseGeneral: () => void;
  /** Buka form tambah pelanggan (nama/no. HP dari pencarian tidak dibawa). */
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

  function chooseGeneral() {
    onChooseGeneral();
    setOpen(false);
    setQuery("");
  }

  const generalSelected = !!value && isGeneral(value);
  const members =
    search.status === "success" ? search.results.filter((customer) => !isGeneral(customer)) : [];

  return (
    <div className={cn("flex min-w-0 items-center gap-2", className)}>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-label={value ? `Pelanggan: ${value.name}. Ganti pelanggan` : "Pilih pelanggan"}
            aria-invalid={invalid || undefined}
            className="flex min-h-14 w-full min-w-0 flex-1 items-center gap-3 rounded-xl border border-input/60 bg-card px-3 py-2 text-left transition-colors duration-150 hover:border-input aria-invalid:border-destructive"
          >
            {value ? (
              <>
                {generalSelected ? <GeneralIcon /> : <UserAvatar name={value.name} />}
                <span className="min-w-0 flex-1 leading-tight">
                  <span className="flex items-center gap-2">
                    <span className="truncate font-semibold">{value.name}</span>
                    {generalSelected ? (
                      <Badge variant="secondary" className="shrink-0">
                        Umum
                      </Badge>
                    ) : (
                      <MembershipBadge
                        customer={value}
                        today={todayJakarta()}
                        compact
                        className="shrink-0"
                      />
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
                <span className="flex-1 text-muted-foreground">
                  Cari pelanggan (nama / no. HP)…
                </span>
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
              <CommandGroup>
                <CommandItem
                  value="__tanpa-member"
                  disabled={general === undefined}
                  onSelect={chooseGeneral}
                  className="gap-3 py-2"
                >
                  <GeneralIcon className="size-8" />
                  <span className="min-w-0 flex-1 leading-tight">
                    <span className="block truncate font-medium">Pelanggan Umum</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {general === undefined ? "Memuat…" : "Tamu tanpa no. HP dan riwayat"}
                    </span>
                  </span>
                  {generalSelected && (
                    <Check className="size-4 text-primary" aria-label="Dipilih" />
                  )}
                </CommandItem>
              </CommandGroup>
              {search.status === "loading" && (
                <div
                  role="status"
                  className="flex items-center gap-2 border-t px-3 py-6 text-sm text-muted-foreground"
                >
                  <LoaderCircle className="size-4 animate-spin" aria-hidden /> Mencari pelanggan…
                </div>
              )}
              {search.status === "error" && (
                <p role="alert" className="border-t px-3 py-6 text-sm text-destructive">
                  {search.message}
                </p>
              )}
              {search.status === "success" && members.length === 0 && (
                <p className="border-t px-3 py-5 text-center text-sm text-muted-foreground">
                  {query.trim() ? "Pelanggan tidak ditemukan." : "Belum ada pelanggan."}
                </p>
              )}
              {members.length > 0 && (
                <>
                  <CommandGroup heading="Pelanggan" className="border-t">
                    {members.map((customer) => (
                      <CommandItem
                        key={customer.id}
                        value={customer.id}
                        onSelect={() => choose(customer)}
                        className="gap-3 py-2"
                      >
                        <UserAvatar name={customer.name} size="sm" />
                        <span className="min-w-0 flex-1 leading-tight">
                          <span className="flex items-center gap-2">
                            <span className="truncate font-medium">{customer.name}</span>
                            <MembershipBadge
                              customer={customer}
                              today={todayJakarta()}
                              className="shrink-0"
                            />
                          </span>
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
                  Tambah pelanggan baru
                </button>
              </div>
            )}
          </Command>
        </PopoverContent>
      </Popover>
      {value && !generalSelected && general !== undefined && (
        <Button
          variant="outline"
          size={null}
          className="w-14 shrink-0 self-stretch rounded-xl [&_svg:not([class*='size-'])]:size-5"
          aria-label="Ganti ke Pelanggan Umum"
          title="Ganti ke Pelanggan Umum"
          onClick={chooseGeneral}
        >
          <UserRoundX />
        </Button>
      )}
    </div>
  );
}
