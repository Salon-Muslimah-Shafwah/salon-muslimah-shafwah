import { useEffect, useRef, useState } from "react";
import { Info, LoaderCircle, Search, UserPlus } from "lucide-react";
import { PhoneInput } from "@/components/phone-input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { UserAvatar } from "@/components/user-avatar";
import { isGeneralCustomer, searchCustomers } from "@/features/kasir/api";
import { FieldError } from "@/features/menu/form-parts";
import { errorMessage } from "@/lib/errors";
import { maskPhone } from "@/lib/format";
import { formatPhone, isPhoneLike } from "@/lib/phone";
import type { Customer } from "@/types/api";
import { membersWithPhone } from "./api";
import { isValidPhone, type AppointmentDraft, type DraftErrors } from "./appointment";

type SearchState =
  | { status: "idle" | "loading" }
  | { status: "error"; message: string }
  | { status: "success"; results: Customer[] };

const visits = (customer: Customer) =>
  customer.totalVisitCount > 0
    ? `${customer.totalVisitCount} kunjungan`
    : "belum pernah berkunjung";

/**
 * Pelanggan di Catat Reservasi: cari member lewat no. HP atau nama lalu ketuk, seperti memilih
 * layanan. Bila belum member, "Pelanggan baru" membuka kolom nama dan no. WhatsApp.
 */
export function CustomerSearch({
  draft,
  update,
  errors,
  adding,
  onAddingChange,
}: {
  draft: AppointmentDraft;
  update: (patch: Partial<AppointmentDraft>) => void;
  errors: DraftErrors;
  /** Mode pelanggan baru (bukan member). */
  adding: boolean;
  onAddingChange: (adding: boolean) => void;
}) {
  const [selected, setSelected] = useState<Customer | null>(null);
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState<SearchState>({ status: "idle" });
  const searchRef = useRef<HTMLInputElement>(null);
  const term = query.trim();
  const searching = !adding && !selected;

  useEffect(() => {
    if (!searching || !term) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setSearch({ status: "loading" });
      searchCustomers(term, controller.signal).then(
        (results) =>
          setSearch({
            status: "success",
            results: results.filter((customer) => !isGeneralCustomer(customer)),
          }),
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
  }, [searching, term]);

  function choose(customer: Customer) {
    setSelected(customer);
    setQuery("");
    setSearch({ status: "idle" });
    onAddingChange(false);
    update({
      customerId: customer.id,
      customerName: customer.name,
      phone: formatPhone(customer.phoneNumber),
    });
  }

  function backToSearch() {
    setSelected(null);
    onAddingChange(false);
    update({ customerId: "", customerName: "", phone: "" });
    requestAnimationFrame(() => searchRef.current?.focus());
  }

  function addNew() {
    onAddingChange(true);
    const phoneLike = isPhoneLike(term);
    update({
      customerId: "",
      customerName: phoneLike ? "" : term,
      phone: phoneLike ? formatPhone(term) : "",
    });
    setQuery("");
    setSearch({ status: "idle" });
  }

  const results = search.status === "success" ? search.results : [];

  return (
    <div className="space-y-2" id="catat-customerName">
      {selected ? (
        <>
          <span className="block text-sm font-medium">Pelanggan*</span>
          <div
            id="catat-phone"
            className="flex min-h-14 items-center gap-3 rounded-lg border border-primary/30 bg-primary-soft/50 px-3.5 py-2.5"
          >
            <UserAvatar name={selected.name} />
            <span className="min-w-0 flex-1 leading-tight">
              <span className="flex items-center gap-2">
                <span className="truncate font-semibold">{selected.name}</span>
                <Badge variant="success" className="shrink-0">
                  Member
                </Badge>
              </span>
              <span className="mt-0.5 block truncate text-sm text-muted-foreground tabular">
                {formatPhone(selected.phoneNumber)}
              </span>
              <span className="block truncate text-xs text-muted-foreground">
                {visits(selected)}
              </span>
            </span>
            <Button type="button" variant="outline" className="shrink-0" onClick={backToSearch}>
              Ganti
            </Button>
          </div>
          <FieldError
            id="catat-phone-error"
            message={
              errors.phone &&
              "No. WhatsApp member ini belum valid. Perbarui di halaman Member atau catat sebagai pelanggan baru."
            }
          />
        </>
      ) : adding ? (
        <NewCustomer
          draft={draft}
          update={update}
          errors={errors}
          onChoose={choose}
          onBack={backToSearch}
        />
      ) : (
        <>
          <Label htmlFor="catat-customer-search">Pelanggan*</Label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              ref={searchRef}
              id="catat-customer-search"
              type="search"
              autoComplete="off"
              placeholder="Cari no. HP atau nama member…"
              className="pl-9"
              value={query}
              onChange={(event) => {
                const value = event.target.value;
                setQuery(isPhoneLike(value) ? formatPhone(value) : value);
                if (!value.trim()) setSearch({ status: "idle" });
              }}
              aria-invalid={!!errors.customerName || undefined}
              aria-describedby={errors.customerName ? "catat-name-error" : "catat-customer-hint"}
            />
          </div>
          <ul
            aria-label="Hasil pencarian pelanggan"
            aria-busy={search.status === "loading" || undefined}
            className="divide-y overflow-hidden rounded-lg border bg-card"
          >
            {term && search.status === "loading" && (
              <li className="flex items-center gap-2 px-4 py-3 text-sm text-muted-foreground">
                <LoaderCircle className="size-4 animate-spin" aria-hidden />
                Mencari…
              </li>
            )}
            {term && search.status === "error" && (
              <li className="px-4 py-3 text-sm text-destructive">{search.message}</li>
            )}
            {term &&
              results.map((customer) => (
                <li key={customer.id}>
                  <button
                    type="button"
                    className="flex min-h-14 w-full items-center gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-muted/50"
                    onClick={() => choose(customer)}
                  >
                    <UserAvatar name={customer.name} />
                    <span className="min-w-0 flex-1 leading-tight">
                      <span className="block truncate text-sm font-medium">{customer.name}</span>
                      <span className="mt-0.5 block truncate text-xs text-muted-foreground tabular">
                        {maskPhone(customer.phoneNumber)} · {visits(customer)}
                      </span>
                    </span>
                    <Badge variant="success" className="shrink-0">
                      Member
                    </Badge>
                  </button>
                </li>
              ))}
            {term && search.status === "success" && !results.length && (
              <li className="px-4 py-3 text-sm text-muted-foreground">
                Tidak ada member dengan “{term}”.
              </li>
            )}
            <li>
              <button
                type="button"
                className="flex min-h-14 w-full items-center gap-3 px-3.5 py-2.5 text-left text-primary transition-colors hover:bg-primary-soft/50"
                onClick={addNew}
              >
                <span
                  aria-hidden
                  className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-primary-soft"
                >
                  <UserPlus className="size-4" />
                </span>
                <span className="min-w-0 flex-1 leading-tight">
                  <span className="block text-sm font-medium">Pelanggan baru</span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    Belum member: isi nama dan no. WhatsApp
                  </span>
                </span>
              </button>
            </li>
          </ul>
          {errors.customerName ? (
            <FieldError id="catat-name-error" message={errors.customerName} />
          ) : (
            <p id="catat-customer-hint" className="text-xs text-muted-foreground">
              Pilih member supaya reservasi langsung tertaut ke riwayatnya.
            </p>
          )}
        </>
      )}
    </div>
  );
}

function NewCustomer({
  draft,
  update,
  errors,
  onChoose,
  onBack,
}: {
  draft: AppointmentDraft;
  update: (patch: Partial<AppointmentDraft>) => void;
  errors: DraftErrors;
  onChoose: (customer: Customer) => void;
  onBack: () => void;
}) {
  const [owners, setOwners] = useState<Customer[]>([]);
  const complete = isValidPhone(draft.phone);

  // Nomor lengkap yang ternyata milik member: beri tahu (backend menautkan otomatis bila tepat satu).
  useEffect(() => {
    if (!complete) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      membersWithPhone(draft.phone, controller.signal).then(setOwners, () => setOwners([]));
    }, 300);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [complete, draft.phone]);

  const matches = complete ? owners : [];

  return (
    <div className="space-y-3 rounded-lg border p-3.5">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-medium">Pelanggan baru</span>
        <Button type="button" variant="link" className="h-11 px-0 md:h-10" onClick={onBack}>
          <Search />
          Cari pelanggan
        </Button>
      </div>
      <div className="space-y-2">
        <Label htmlFor="catat-name">Nama pelanggan*</Label>
        <Input
          id="catat-name"
          autoComplete="off"
          value={draft.customerName}
          onChange={(event) => update({ customerName: event.target.value })}
          aria-invalid={!!errors.customerName || undefined}
          aria-describedby={errors.customerName ? "catat-name-error" : undefined}
        />
        <FieldError id="catat-name-error" message={errors.customerName} />
      </div>
      <div className="space-y-2" id="catat-phone">
        <Label htmlFor="catat-phone-input">No. WhatsApp*</Label>
        <PhoneInput
          id="catat-phone-input"
          autoComplete="off"
          placeholder="0812-3456-7890"
          value={draft.phone}
          onValueChange={(phone) => update({ phone })}
          aria-invalid={!!errors.phone || undefined}
          aria-describedby={errors.phone ? "catat-phone-error" : undefined}
        />
        <FieldError id="catat-phone-error" message={errors.phone} />
        {matches.length > 0 && (
          <div
            role="status"
            className="space-y-2 rounded-lg border border-info/30 bg-tone-blue-soft px-3 py-2.5 text-sm text-info"
          >
            <p className="flex gap-2">
              <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
              {matches.length === 1 ? (
                <span>
                  No. ini terdaftar atas nama <strong>{matches[0].name}</strong>. Reservasi akan
                  ditautkan otomatis ke member ini.
                </span>
              ) : (
                <span>
                  No. ini dipakai {matches.length} member, jadi tidak ditautkan otomatis. Pilih
                  salah satu bila memang member.
                </span>
              )}
            </p>
            <div className="flex flex-wrap gap-2">
              {matches.map((customer) => (
                <Button
                  key={customer.id}
                  type="button"
                  variant="outline"
                  className="bg-card"
                  onClick={() => onChoose(customer)}
                >
                  Pilih {customer.name}
                </Button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
