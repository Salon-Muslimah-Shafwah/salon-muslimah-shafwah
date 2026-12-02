import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import {
  Cake,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Gift,
  Plus,
  Search,
  UserRound,
  X,
} from "lucide-react";
import { UserAvatar } from "@/components/layout/user-avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { findGeneralCustomer, isGeneralCustomer } from "@/features/kasir/api";
import { useRequest } from "@/hooks/use-request";
import { formatDate, maskPhone } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Customer } from "@/types/api";
import { listCustomers, MEMBER_PAGE_SIZE, upcomingBirthdays } from "./api";
import {
  birthdayOffset,
  birthdayRelative,
  formatBirthday,
  isBirthdaySoon,
  todayJakarta,
} from "./birthday";
import { BirthdayTemplateDialog } from "./birthday-template-dialog";
import { MemberFormSheet } from "./member-form";

type Filter = "all" | "birthday";

export function lastVisitLabel(customer: Customer) {
  return customer.totalVisitCount > 0 ? formatDate(customer.lastVisitDate) : "Belum pernah";
}

export function BirthdayBadge({ customer, today }: { customer: Customer; today: string }) {
  if (!customer.birthDate || !isBirthdaySoon(customer.birthDate, today)) return null;
  const offset = birthdayOffset(customer.birthDate, today);
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-brand-pink-soft px-2 py-0.5 text-xs font-medium text-brand-pink-hover">
      <Cake className="size-3" aria-hidden />
      {offset === 0 ? "Hari ini" : birthdayRelative(offset)}
    </span>
  );
}

export function MemberListPage() {
  const navigate = useNavigate();
  const today = todayJakarta();
  const [input, setInput] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [page, setPage] = useState(1);
  const [version, setVersion] = useState(0);
  const [formOpen, setFormOpen] = useState(false);
  const [templateOpen, setTemplateOpen] = useState(false);

  // Pencarian instan dengan jeda 300ms.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setQuery(input.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [input]);

  const summary = useRequest(`member-summary-${version}`, async (signal) => {
    const [all, birthdays, general] = await Promise.all([
      listCustomers({ page: 1 }, signal),
      upcomingBirthdays(today, signal),
      findGeneralCustomer(signal),
    ]);
    return {
      members: all.total - (general ? 1 : 0),
      birthdays: birthdays.filter((customer) => !isGeneralCustomer(customer)).length,
    };
  });

  const list = useRequest(`member-list-${filter}-${query}-${page}-${version}`, async (signal) => {
    if (filter === "birthday") {
      const term = query.toLowerCase();
      const data = (await upcomingBirthdays(today, signal))
        .filter(
          (customer) =>
            !term ||
            customer.name.toLowerCase().includes(term) ||
            customer.phoneNumber.includes(term),
        )
        .sort((a, b) => birthdayOffset(a.birthDate!, today) - birthdayOffset(b.birthDate!, today));
      return { data, total: data.length, page: 1, limit: data.length || 1 };
    }
    return listCustomers({ q: query, page }, signal);
  });

  const rows =
    list.state.status === "success"
      ? list.state.data.data.filter((c) => !isGeneralCustomer(c))
      : [];
  const total = list.state.status === "success" ? list.state.data.total : 0;
  const pages = Math.max(1, Math.ceil(total / MEMBER_PAGE_SIZE));
  const first = (page - 1) * MEMBER_PAGE_SIZE + 1;

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-6xl space-y-5 px-4 py-5 pb-28 md:px-6 md:pb-8">
        <div className="flex flex-wrap items-center gap-3">
          <div className="mr-auto">
            <h2 className="text-xl font-semibold md:text-2xl">Member</h2>
            <p className="text-sm text-muted-foreground">
              {summary.state.status === "success"
                ? `${summary.state.data.members} pelanggan terdaftar`
                : "Data pelanggan salon"}
            </p>
          </div>
          <Button variant="outline" onClick={() => setTemplateOpen(true)}>
            <Gift />
            <span className="hidden sm:inline">Atur Voucher Ulang Tahun</span>
            <span className="sm:hidden">Voucher Ultah</span>
          </Button>
          <Button className="hidden md:flex" onClick={() => setFormOpen(true)}>
            <Plus />
            Tambah Member
          </Button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <StatCard
            icon={<UserRound className="size-5" aria-hidden />}
            label="Total Member"
            value={summary.state.status === "success" ? summary.state.data.members : null}
          />
          <StatCard
            accent
            icon={<Cake className="size-5" aria-hidden />}
            label="Ulang tahun 7 hari ke depan"
            value={summary.state.status === "success" ? summary.state.data.birthdays : null}
          />
        </div>

        <div className="space-y-3">
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              type="search"
              aria-label="Cari member"
              placeholder="Cari nama atau no. HP…"
              className="pr-10 pl-9 [&::-webkit-search-cancel-button]:hidden"
              value={input}
              onChange={(event) => setInput(event.target.value)}
            />
            {input && (
              <Button
                variant="ghost"
                size="icon-sm"
                className="absolute top-1/2 right-1.5 -translate-y-1/2"
                aria-label="Hapus pencarian"
                onClick={() => setInput("")}
              >
                <X />
              </Button>
            )}
          </div>
          <div
            role="group"
            aria-label="Filter member"
            className="flex gap-2 overflow-x-auto scrollbar-none"
          >
            {(
              [
                ["all", "Semua"],
                ["birthday", "🎂 Ulang tahun 7 hari"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={filter === value}
                onClick={() => {
                  setFilter(value);
                  setPage(1);
                }}
                className={cn(
                  "h-10 shrink-0 rounded-full border px-4 text-sm font-medium whitespace-nowrap transition-colors",
                  filter === value
                    ? "border-primary/30 bg-primary-soft text-primary"
                    : "bg-card hover:border-primary/40",
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {list.state.status === "loading" && <ListSkeleton />}
        {list.state.status === "error" && (
          <div className="flex flex-col items-center gap-3 rounded-xl border bg-card px-6 py-12 text-center">
            <CircleAlert className="size-8 text-destructive" aria-hidden />
            <p className="text-muted-foreground">{list.state.message}</p>
            <Button onClick={list.retry}>Coba lagi</Button>
          </div>
        )}
        {list.state.status === "success" && !rows.length && (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed bg-card px-6 py-12 text-center">
            <Search className="size-8 text-muted-foreground" aria-hidden />
            <p className="max-w-sm text-muted-foreground">
              {query
                ? "Member tidak ditemukan. Coba nama atau no. HP lain, atau tambah member baru."
                : filter === "birthday"
                  ? "Tidak ada member yang berulang tahun dalam 7 hari ke depan."
                  : "Belum ada member terdaftar."}
            </p>
            {filter === "all" && (
              <Button onClick={() => setFormOpen(true)}>
                <Plus />
                Tambah Member
              </Button>
            )}
          </div>
        )}
        {rows.length > 0 && (
          <>
            <div className="hidden overflow-hidden rounded-xl border bg-card md:block">
              <table className="w-full text-sm">
                <thead className="bg-surface-muted text-left text-xs text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 font-medium">Nama</th>
                    <th className="px-4 py-3 font-medium">No. HP</th>
                    <th className="hidden px-4 py-3 font-medium lg:table-cell">Alamat</th>
                    <th className="px-4 py-3 font-medium">Ulang Tahun</th>
                    <th className="px-4 py-3 text-right font-medium">Kunjungan</th>
                    <th className="px-4 py-3 font-medium">Terakhir Datang</th>
                    <th className="px-4 py-3">
                      <span className="sr-only">Aksi</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {rows.map((customer) => (
                    <tr
                      key={customer.id}
                      className="cursor-pointer transition-colors hover:bg-muted/50"
                      onClick={() => navigate(`/member/${customer.id}`)}
                    >
                      <td className="px-4 py-3">
                        <span className="flex items-center gap-3">
                          <UserAvatar name={customer.name} className="size-8 text-xs" />
                          <span className="font-medium">{customer.name}</span>
                        </span>
                      </td>
                      <td className="px-4 py-3 tabular text-muted-foreground">
                        {maskPhone(customer.phoneNumber)}
                      </td>
                      <td className="hidden max-w-56 truncate px-4 py-3 text-muted-foreground lg:table-cell">
                        {customer.address || "—"}
                      </td>
                      <td className="px-4 py-3">
                        <span className="flex flex-wrap items-center gap-2">
                          {customer.birthDate ? formatBirthday(customer.birthDate) : "—"}
                          <BirthdayBadge customer={customer} today={today} />
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right tabular">{customer.totalVisitCount}</td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {lastVisitLabel(customer)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button variant="ghost" size="sm" asChild>
                          <Link
                            to={`/member/${customer.id}`}
                            onClick={(event) => event.stopPropagation()}
                          >
                            Detail
                          </Link>
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <ul className="space-y-2.5 md:hidden">
              {rows.map((customer) => (
                <li key={customer.id}>
                  <Link
                    to={`/member/${customer.id}`}
                    className="flex items-center gap-3 rounded-xl border bg-card p-3.5 shadow-xs active:bg-muted"
                  >
                    <UserAvatar name={customer.name} />
                    <span className="min-w-0 flex-1 leading-tight">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="truncate font-semibold">{customer.name}</span>
                        <BirthdayBadge customer={customer} today={today} />
                      </span>
                      <span className="mt-1 block text-xs text-muted-foreground tabular">
                        {maskPhone(customer.phoneNumber)}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {customer.totalVisitCount > 0
                          ? `${customer.totalVisitCount} kunjungan · terakhir ${lastVisitLabel(customer)}`
                          : "Belum pernah berkunjung"}
                      </span>
                    </span>
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>

            {filter === "all" && pages > 1 && (
              <nav aria-label="Halaman" className="flex items-center justify-between gap-3 text-sm">
                <p className="text-muted-foreground tabular">
                  {first}–{Math.min(first + MEMBER_PAGE_SIZE - 1, total)} dari {total}
                </p>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="icon"
                    aria-label="Halaman sebelumnya"
                    disabled={page <= 1}
                    onClick={() => setPage(page - 1)}
                  >
                    <ChevronLeft />
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    aria-label="Halaman berikutnya"
                    disabled={page >= pages}
                    onClick={() => setPage(page + 1)}
                  >
                    <ChevronRight />
                  </Button>
                </div>
              </nav>
            )}
          </>
        )}
      </div>

      <Button
        size="icon-lg"
        className="fixed right-4 bottom-[calc(80px+env(safe-area-inset-bottom))] z-20 size-14 rounded-full shadow-lg md:hidden"
        aria-label="Tambah Member"
        onClick={() => setFormOpen(true)}
      >
        <Plus className="size-6" />
      </Button>

      <MemberFormSheet
        open={formOpen}
        onOpenChange={setFormOpen}
        onSaved={(customer) => {
          setVersion((value) => value + 1);
          navigate(`/member/${customer.id}`);
        }}
      />
      <BirthdayTemplateDialog open={templateOpen} onOpenChange={setTemplateOpen} />
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
  accent,
}: {
  icon: React.ReactNode;
  label: string;
  value: number | null;
  accent?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-xl border bg-card p-4",
        accent && "border-brand-pink/30 bg-brand-pink-soft/60",
      )}
    >
      <span
        className={cn(
          "flex size-10 shrink-0 items-center justify-center rounded-lg",
          accent ? "bg-card text-brand-pink-hover" : "bg-primary-soft text-primary",
        )}
      >
        {icon}
      </span>
      <span className="min-w-0">
        <span className="block text-xs text-muted-foreground">{label}</span>
        {value === null ? (
          <Skeleton className="mt-1 h-6 w-10" />
        ) : (
          <span className="block text-2xl font-bold tabular">{value}</span>
        )}
      </span>
    </div>
  );
}

function ListSkeleton() {
  return (
    <div role="status" aria-label="Memuat member" className="space-y-2.5">
      {Array.from({ length: 6 }, (_, index) => (
        <Skeleton key={index} className="h-16 w-full" />
      ))}
    </div>
  );
}
