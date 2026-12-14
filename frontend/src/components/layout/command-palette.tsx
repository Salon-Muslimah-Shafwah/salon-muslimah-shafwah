import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { LoaderCircle } from "lucide-react";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { UserAvatar } from "@/components/user-avatar";
import { isGeneralCustomer } from "@/features/kasir/api";
import { listCustomers } from "@/features/member/api";
import { errorMessage } from "@/lib/errors";
import { maskPhone } from "@/lib/format";
import type { Customer } from "@/types/api";
import type { NavItem } from "./nav";

type MemberSearch =
  | { status: "idle" | "loading" }
  | { status: "error"; message: string }
  | { status: "success"; results: Customer[] };

/** Pencarian global (Ctrl/⌘ K): pindah halaman atau buka detail member. */
export function CommandPalette({
  items,
  open,
  onOpenChange,
}: {
  items: NavItem[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [members, setMembers] = useState<MemberSearch>({ status: "idle" });
  const term = query.trim();

  useEffect(() => {
    if (!open || term.length < 2) {
      setMembers({ status: "idle" });
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setMembers({ status: "loading" });
      listCustomers({ q: term, page: 1 }, controller.signal).then(
        (page) =>
          setMembers({
            status: "success",
            results: page.data.filter((customer) => !isGeneralCustomer(customer)).slice(0, 8),
          }),
        (error: unknown) => {
          if (!controller.signal.aborted)
            setMembers({ status: "error", message: errorMessage(error) });
        },
      );
    }, 250);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [open, term]);

  function close(next: boolean) {
    onOpenChange(next);
    if (!next) setQuery("");
  }

  function go(path: string) {
    close(false);
    void navigate(path);
  }

  const pages = items.filter((item) => item.label.toLowerCase().includes(term.toLowerCase()));

  return (
    <CommandDialog
      open={open}
      onOpenChange={close}
      title="Pencarian"
      description="Cari halaman atau pelanggan"
      className="sm:max-w-lg"
    >
      <Command shouldFilter={false}>
        <CommandInput
          value={query}
          onValueChange={setQuery}
          placeholder="Cari halaman, nama, atau no. HP pelanggan…"
        />
        <CommandList className="max-h-96">
          {pages.length > 0 && (
            <CommandGroup heading="Halaman">
              {pages.map(({ to, label, icon: Icon }) => (
                <CommandItem key={to} value={`page-${to}`} onSelect={() => go(to)}>
                  <Icon className="text-muted-foreground" aria-hidden />
                  {label}
                </CommandItem>
              ))}
            </CommandGroup>
          )}
          <CommandGroup heading="Pelanggan">
            {members.status === "idle" && (
              <p className="px-2 py-2 text-sm text-muted-foreground">
                Ketik minimal 2 huruf nama atau nomor HP.
              </p>
            )}
            {members.status === "loading" && (
              <p className="flex items-center gap-2 px-2 py-2 text-sm text-muted-foreground">
                <LoaderCircle className="size-4 animate-spin" aria-hidden />
                Mencari pelanggan…
              </p>
            )}
            {members.status === "error" && (
              <p role="alert" className="px-2 py-2 text-sm text-danger">
                {members.message}
              </p>
            )}
            {members.status === "success" &&
              members.results.map((customer) => (
                <CommandItem
                  key={customer.id}
                  value={`member-${customer.id}`}
                  onSelect={() => go(`/member/${customer.id}`)}
                >
                  <UserAvatar name={customer.name} size="sm" />
                  <span className="min-w-0 flex-1 truncate">{customer.name}</span>
                  <span className="text-xs text-muted-foreground tabular">
                    {maskPhone(customer.phoneNumber)}
                  </span>
                </CommandItem>
              ))}
          </CommandGroup>
          {members.status === "success" && members.results.length === 0 && (
            <CommandEmpty>Pelanggan dengan kata kunci itu tidak ditemukan.</CommandEmpty>
          )}
        </CommandList>
      </Command>
    </CommandDialog>
  );
}
