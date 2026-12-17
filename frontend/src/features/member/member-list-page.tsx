import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import {
  Cake,
  ChevronLeft,
  ChevronRight,
  CalendarClock,
  CircleAlert,
  Gift,
  MessageCircleHeart,
  Plus,
  Search,
  Users,
  X,
} from "lucide-react";
import { FactCard } from "@/components/metric-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { UserAvatar } from "@/components/user-avatar";
import { findGeneralCustomer, isGeneralCustomer } from "@/features/kasir/api";
import { useRequest } from "@/hooks/use-request";
import { cn } from "@/lib/utils";
import { formatDate, maskPhone } from "@/lib/format";
import { phoneDigits, phoneSearchTerm } from "@/lib/phone";
import type { Customer, MembershipFilter } from "@/types/api";
import { countMembers, listCustomers, MEMBER_PAGE_SIZE, upcomingBirthdays } from "./api";
import {
  birthdayOffset,
  birthdayRelative,
  formatBirthday,
  isBirthdaySoon,
  todayJakarta,
} from "./birthday";
import { BirthdayTemplateDialog } from "./birthday-template-dialog";
import { MemberFormSheet } from "./member-form";
import { MembershipBadge } from "./membership-badge";
import { RenewalReminderButton } from "./membership-reminder";
import { MembershipSettingsDialog } from "./membership-settings-dialog";
import { SegmentBadge } from "./segment-badge";
import { SegmentAdvice, SegmentList } from "./segment-list";
import {
  greetingList,
  matchesSearch,
  NEEDS_GREETING,
  SEGMENT_ORDER,
  type MemberSegment,
} from "./segment";
import { useSegments } from "./use-segments";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card } from "@/components/ui/card";

/** Selama demo memakai dataset SCRUM-18, label data sintetis wajib tampil (aturan SCRUM-21). */
const SYNTHETIC_NOTICE = "Data contoh (sintetis) untuk prototipe";

type Filter = "all" | "member" | "expiring" | "expired" | "birthday" | "greet" | MemberSegment;
type MemberFilter = Extract<Filter, "member" | "expiring" | "expired">;
const MEMBER_FILTERS: Record<MemberFilter, { label: string; query: MembershipFilter }> = {
  member: { label: "Member aktif", query: "active" },
  expiring: { label: "Segera berakhir", query: "expiring" },
  expired: { label: "Member berakhir", query: "expired" },
};
const isMemberFilter = (filter: Filter): filter is MemberFilter => filter in MEMBER_FILTERS;

export function lastVisitLabel(customer: Customer) {
  return customer.totalVisitCount > 0 ? formatDate(customer.lastVisitDate) : "Belum pernah";
}

export function BirthdayBadge({ customer, today }: { customer: Customer; today: string }) {
  if (!customer.birthDate || !isBirthdaySoon(customer.birthDate, today)) return null;
  const offset = birthdayOffset(customer.birthDate, today);
  return (
    <Badge variant="birthday">
      <Cake aria-hidden />
      {offset === 0 ? "Hari ini" : birthdayRelative(offset)}
    </Badge>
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
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Pencarian instan dengan jeda 300ms.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setQuery(input.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [input]);

  const summary = useRequest(`member-summary-${version}`, async (signal) => {
    const [all, members, expiring, expired, birthdays, general] = await Promise.all([
      listCustomers({ page: 1 }, signal),
      countMembers(signal),
      countMembers(signal, "expiring"),
      countMembers(signal, "expired"),
      upcomingBirthdays(today, signal),
      findGeneralCustomer(signal),
    ]);
    return {
      customers: all.total - (general ? 1 : 0),
      members,
      expiring,
      expired,
      birthdays: birthdays.filter((customer) => !isGeneralCustomer(customer)).length,
    };
  });

  // Segmen RFM dimuat terpisah: kalau gagal, daftar member tetap tampil tanpa kolom segmen.
  const segments = useSegments(version);
  const segmentData = segments.state.status === "success" ? segments.state.data : null;
  const segmentOf = new Map(segmentData?.members.map((member) => [member.id, member]) ?? []);
  const segmentView = filter !== "all" && filter !== "birthday" && !isMemberFilter(filter);
  const reminderView = filter === "expiring" || filter === "expired";
  // Daftar pengingat menambah kolom Berakhir; kolom pelengkap disembunyikan di layar menengah.
  const wideOnly = reminderView ? "hidden xl:table-cell" : "";
  const largeOnly = reminderView ? "hidden lg:table-cell" : "";
  const segmentRows = segmentData
    ? (filter === "greet"
        ? greetingList(segmentData.members)
        : segmentData.members.filter((member) => member.segment === filter)
      ).filter((member) => matchesSearch(member, query))
    : [];
  const chooseFilter = (next: Filter) => {
    setFilter(next);
    setPage(1);
  };

  const list = useRequest(`member-list-${filter}-${query}-${page}-${version}`, async (signal) => {
    if (segmentView) return { data: [], total: 0, page: 1, limit: 1 };
    if (filter === "birthday") {
      const term = phoneSearchTerm(query).toLowerCase();
      const data = (await upcomingBirthdays(today, signal))
        .filter(
          (customer) =>
            !term ||
            customer.name.toLowerCase().includes(term) ||
            phoneDigits(customer.phoneNumber).includes(term),
        )
        .sort((a, b) => birthdayOffset(a.birthDate!, today) - birthdayOffset(b.birthDate!, today));
      return { data, total: data.length, page: 1, limit: data.length || 1 };
    }
    return listCustomers(
      {
        q: query,
        page,
        membership: isMemberFilter(filter) ? MEMBER_FILTERS[filter].query : undefined,
      },
      signal,
    );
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
      <div className="mx-auto max-w-6xl space-y-5 px-4 py-5 pb-8 md:px-6">
        <FactCard
          label="Ringkasan pelanggan"
          facts={[
            {
              label: "Total pelanggan",
              value: summary.state.status === "success" ? summary.state.data.customers : "—",
              icon: Users,
              tone: "green",
              note:
                summary.state.status === "success" ? (
                  <>
                    <button
                      type="button"
                      className={noteLink}
                      onClick={() => chooseFilter("member")}
                    >
                      {summary.state.data.members} member aktif
                    </button>
                    {summary.state.data.expiring > 0 && (
                      <>
                        {" · "}
                        <button
                          type="button"
                          className={cn(noteLink, "text-warning")}
                          onClick={() => chooseFilter("expiring")}
                        >
                          {summary.state.data.expiring} segera berakhir
                        </button>
                      </>
                    )}
                  </>
                ) : (
                  "Tanpa Pelanggan Umum"
                ),
              action: (
                <Button variant="outline" onClick={() => setSettingsOpen(true)}>
                  <CalendarClock />
                  Aturan member
                </Button>
              ),
            },
            {
              label: "Ulang tahun 7 hari",
              value: summary.state.status === "success" ? summary.state.data.birthdays : "—",
              icon: Cake,
              tone: "pink",
              note: "Termasuk hari ini",
              action: (
                <Button variant="outline" onClick={() => setTemplateOpen(true)}>
                  <Gift />
                  Atur voucher
                </Button>
              ),
            },
            {
              label: "Perlu disapa",
              value: segmentData
                ? NEEDS_GREETING.reduce((sum, s) => sum + segmentData.summary.counts[s], 0)
                : "—",
              icon: MessageCircleHeart,
              tone: "amber",
              note: segmentData
                ? `At Risk ${segmentData.summary.counts["At Risk"]} · Potensial ${segmentData.summary.counts.Potensial}`
                : segments.state.status === "error"
                  ? "Segmen gagal dimuat"
                  : "Memuat segmen…",
              action: (
                <Button
                  variant="outline"
                  disabled={!segmentData}
                  onClick={() => chooseFilter("greet")}
                >
                  Lihat daftar
                </Button>
              ),
            },
          ]}
        />
        <div className="grid grid-cols-2 gap-2 sm:hidden">
          <Button variant="outline" onClick={() => setSettingsOpen(true)}>
            <CalendarClock />
            Aturan member
          </Button>
          <Button variant="outline" onClick={() => setTemplateOpen(true)}>
            <Gift />
            Atur voucher
          </Button>
        </div>

        <Card
          role="region"
          aria-labelledby="member-list-title"
          className="py-0 gap-0 overflow-hidden shadow-xs"
        >
          <div className="flex flex-col gap-3 border-b px-4 py-3.5 md:px-5 lg:flex-row lg:flex-wrap lg:items-center">
            <div className="flex items-center justify-between gap-3 lg:mr-auto lg:min-w-0 lg:flex-1">
              <div>
                <h2 id="member-list-title" className="text-base font-semibold">
                  {isMemberFilter(filter)
                    ? filter === "member"
                      ? "Daftar member"
                      : MEMBER_FILTERS[filter].label
                    : "Daftar pelanggan"}
                </h2>
                <p className="text-xs text-muted-foreground tabular" aria-live="polite">
                  {segmentView
                    ? segmentData
                      ? `${segmentRows.length} pelanggan · kunjungan ${segmentData.lookbackDays} hari terakhir · ${SYNTHETIC_NOTICE}`
                      : "Memuat segmen…"
                    : list.state.status !== "success"
                      ? "Memuat…"
                      : filter === "birthday"
                        ? `${rows.length} ulang tahun dalam 7 hari`
                        : query
                          ? `Hasil untuk "${query}"`
                          : filter === "member"
                            ? "Member yang masih berlaku hari ini"
                            : filter === "expiring"
                              ? "Berakhir dalam 14 hari · tawarkan perpanjangan"
                              : filter === "expired"
                                ? "Masa member sudah habis · benefit tidak berlaku"
                                : "Pelanggan terbaru di atas"}
                </p>
              </div>
              <Button className="lg:hidden" onClick={() => setFormOpen(true)}>
                <Plus />
                Tambah
              </Button>
            </div>
            <div className="relative lg:w-72">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <Input
                type="search"
                aria-label="Cari pelanggan"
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
            {/* Baris kedua di laptop: filter + segmen, supaya kolom cari tidak terjepit. */}
            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center lg:order-last lg:w-full">
              <Tabs
                value={filter}
                onValueChange={(value) => chooseFilter(value as Filter)}
                className="min-w-0 sm:shrink-0"
              >
                <TabsList
                  aria-label="Filter pelanggan"
                  className="w-full max-w-full justify-start overflow-x-auto scrollbar-none lg:w-fit"
                >
                  {(
                    [
                      ["all", "Semua"],
                      ["member", "Member"],
                      ["greet", "Perlu disapa"],
                      ["birthday", "Ulang tahun 7 hari"],
                    ] as const
                  ).map(([value, label]) => (
                    <TabsTrigger key={value} value={value} className="lg:flex-none">
                      {value === "birthday" && <Cake aria-hidden />}
                      {value === "greet" && <MessageCircleHeart aria-hidden />}
                      {value === "birthday" ? (
                        <span>
                          Ulang tahun<span className="hidden sm:inline"> 7 hari</span>
                        </span>
                      ) : (
                        label
                      )}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>
              <div className="grid grid-cols-2 gap-3 sm:flex">
                <Select
                  value={isMemberFilter(filter) ? filter : ""}
                  onValueChange={(value) => chooseFilter(value as MemberFilter)}
                >
                  <SelectTrigger
                    aria-label="Saring status member"
                    className="w-full bg-card data-placeholder:text-muted-foreground sm:w-48"
                  >
                    <SelectValue placeholder="Status member" />
                  </SelectTrigger>
                  <SelectContent position="popper">
                    {(Object.keys(MEMBER_FILTERS) as MemberFilter[]).map((value) => (
                      <SelectItem key={value} value={value} className="min-h-10">
                        {MEMBER_FILTERS[value].label}
                        {summary.state.status === "success" &&
                          ` (${
                            value === "member"
                              ? summary.state.data.members
                              : summary.state.data[value]
                          })`}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select
                  value={SEGMENT_ORDER.includes(filter as MemberSegment) ? filter : ""}
                  onValueChange={(value) => chooseFilter(value as MemberSegment)}
                  disabled={!segmentData}
                >
                  <SelectTrigger
                    aria-label="Saring per segmen"
                    className="w-full bg-card data-placeholder:text-muted-foreground sm:w-44"
                  >
                    <SelectValue placeholder="Segmen" />
                  </SelectTrigger>
                  <SelectContent position="popper">
                    {SEGMENT_ORDER.map((segment) => (
                      <SelectItem key={segment} value={segment} className="min-h-10">
                        {segment} ({segmentData?.summary.counts[segment] ?? 0})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <Button className="hidden lg:inline-flex" onClick={() => setFormOpen(true)}>
              <Plus />
              Tambah Pelanggan
            </Button>
          </div>

          {segmentView && (
            <>
              {segments.state.status === "loading" && <ListSkeleton />}
              {segments.state.status === "error" && (
                <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
                  <CircleAlert className="size-8 text-destructive" aria-hidden />
                  <p className="text-muted-foreground">{segments.state.message}</p>
                  <Button onClick={segments.retry}>Coba lagi</Button>
                </div>
              )}
              {segmentData && (
                <>
                  <SegmentAdvice segments={filter === "greet" ? NEEDS_GREETING : [filter]} />
                  <SegmentList
                    key={`${filter}-${query}`}
                    members={segmentRows}
                    data={segmentData}
                    empty={
                      query
                        ? "Pelanggan tidak ditemukan di segmen ini."
                        : filter === "greet"
                          ? "Tidak ada pelanggan yang perlu disapa saat ini."
                          : "Belum ada pelanggan di segmen ini."
                    }
                  />
                </>
              )}
            </>
          )}
          {!segmentView && list.state.status === "loading" && <ListSkeleton />}
          {!segmentView && list.state.status === "error" && (
            <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
              <CircleAlert className="size-8 text-destructive" aria-hidden />
              <p className="text-muted-foreground">{list.state.message}</p>
              <Button onClick={list.retry}>Coba lagi</Button>
            </div>
          )}
          {!segmentView && list.state.status === "success" && !rows.length && (
            <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
              <p className="max-w-sm text-muted-foreground">
                {query
                  ? "Pelanggan tidak ditemukan. Coba nama atau no. HP lain, atau tambah pelanggan baru."
                  : filter === "birthday"
                    ? "Tidak ada pelanggan yang berulang tahun dalam 7 hari ke depan."
                    : filter === "member"
                      ? "Belum ada member. Buka profil pelanggan lalu pilih Jadikan Member."
                      : filter === "expiring"
                        ? "Tidak ada member yang berakhir dalam 14 hari ke depan."
                        : filter === "expired"
                          ? "Belum ada member yang masa berlakunya habis."
                          : "Belum ada pelanggan terdaftar."}
              </p>
              {filter === "all" && (
                <Button onClick={() => setFormOpen(true)}>
                  <Plus />
                  Tambah Pelanggan
                </Button>
              )}
            </div>
          )}
          {!segmentView && rows.length > 0 && (
            <>
              <div className="hidden md:block">
                <Table className="w-full text-sm [&_td]:whitespace-normal [&_th]:whitespace-normal">
                  <TableHeader className="border-b text-left text-muted-foreground">
                    <TableRow>
                      <TableHead className="px-3 py-3 xl:px-4 font-medium">Nama</TableHead>
                      <TableHead className={cn("px-3 py-3 xl:px-4 font-medium", largeOnly)}>
                        No. HP
                      </TableHead>
                      <TableHead
                        className={cn("px-3 py-3 xl:px-4 font-medium", wideOnly)}
                        title="Segmen RFM dari kunjungan 180 hari terakhir"
                      >
                        Segmen
                      </TableHead>
                      {!reminderView && (
                        <>
                          <TableHead className="hidden px-3 py-3 xl:px-4 font-medium lg:table-cell">
                            Alamat
                          </TableHead>
                          <TableHead className="px-3 py-3 xl:px-4 font-medium">
                            Ulang Tahun
                          </TableHead>
                        </>
                      )}
                      <TableHead
                        className={cn("px-3 py-3 xl:px-4 text-right font-medium", wideOnly)}
                        title="Jumlah transaksi tercatat sepanjang waktu"
                      >
                        Kunjungan
                      </TableHead>
                      <TableHead className={cn("px-3 py-3 xl:px-4 font-medium", wideOnly)}>
                        Terakhir Datang
                      </TableHead>
                      {reminderView && (
                        <TableHead className="px-3 py-3 xl:px-4 text-right font-medium">
                          Berakhir
                        </TableHead>
                      )}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((customer) => (
                      <TableRow
                        key={customer.id}
                        className="group cursor-pointer transition-colors duration-150 hover:bg-muted/50"
                        onClick={() => navigate(`/member/${customer.id}`)}
                      >
                        <TableCell className="px-3 py-3 xl:px-4">
                          <span className="flex items-center gap-3">
                            <UserAvatar name={customer.name} size="sm" />
                            <span className="flex flex-col items-start gap-1">
                              <Link
                                to={`/member/${customer.id}`}
                                onClick={(event) => event.stopPropagation()}
                                className="font-semibold underline-offset-4 decoration-foreground/30 group-hover:underline"
                              >
                                {customer.name}
                              </Link>
                              <MembershipBadge customer={customer} today={today} />
                            </span>
                          </span>
                        </TableCell>
                        <TableCell
                          className={cn(
                            "px-3 py-3 xl:px-4 tabular text-muted-foreground",
                            largeOnly,
                          )}
                        >
                          {maskPhone(customer.phoneNumber)}
                        </TableCell>
                        <TableCell className={cn("px-3 py-3 xl:px-4", wideOnly)}>
                          {segmentOf.get(customer.id) ? (
                            <SegmentBadge
                              segment={segmentOf.get(customer.id)!.segment}
                              member={segmentOf.get(customer.id)}
                              lookbackDays={segmentData?.lookbackDays}
                            />
                          ) : (
                            <span
                              className="text-muted-foreground"
                              title={
                                segmentData ? "Tidak berkunjung dalam 180 hari terakhir" : undefined
                              }
                            >
                              —
                            </span>
                          )}
                        </TableCell>
                        {!reminderView && (
                          <>
                            <TableCell className="hidden max-w-56 truncate px-3 py-3 xl:px-4 text-muted-foreground lg:table-cell">
                              {customer.address || "—"}
                            </TableCell>
                            <TableCell className="px-3 py-3 xl:px-4">
                              <span className="flex flex-wrap items-center gap-2">
                                {customer.birthDate ? formatBirthday(customer.birthDate) : "—"}
                                <BirthdayBadge customer={customer} today={today} />
                              </span>
                            </TableCell>
                          </>
                        )}
                        <TableCell className={cn("px-3 py-3 xl:px-4 text-right tabular", wideOnly)}>
                          {customer.totalVisitCount}
                        </TableCell>
                        <TableCell
                          className={cn("px-3 py-3 xl:px-4 text-muted-foreground", wideOnly)}
                        >
                          {lastVisitLabel(customer)}
                        </TableCell>
                        {reminderView && (
                          <TableCell className="px-4 py-2">
                            <span className="flex items-center justify-end gap-3">
                              <span className="tabular whitespace-nowrap">
                                {customer.memberUntil ? formatDate(customer.memberUntil) : "—"}
                              </span>
                              <RenewalReminderButton
                                customer={customer}
                                today={today}
                                labelClassName="sr-only xl:not-sr-only"
                              />
                            </span>
                          </TableCell>
                        )}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <ul className="divide-y md:hidden">
                {rows.map((customer) => (
                  <li key={customer.id} className="flex items-center">
                    <Link
                      to={`/member/${customer.id}`}
                      className="flex min-w-0 flex-1 items-center gap-3 px-4 py-3 transition-colors active:bg-muted"
                    >
                      <UserAvatar name={customer.name} />
                      <span className="min-w-0 flex-1 leading-tight">
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="truncate font-semibold">{customer.name}</span>
                          <MembershipBadge customer={customer} today={today} />
                          <BirthdayBadge customer={customer} today={today} />
                          {segmentOf.get(customer.id) && (
                            <SegmentBadge segment={segmentOf.get(customer.id)!.segment} />
                          )}
                        </span>
                        <span className="mt-1 block text-xs text-muted-foreground tabular">
                          {maskPhone(customer.phoneNumber)}
                        </span>
                        <span className="block text-xs text-muted-foreground">
                          {reminderView && customer.memberUntil
                            ? `Berakhir ${formatDate(customer.memberUntil)}`
                            : customer.totalVisitCount > 0
                              ? `${customer.totalVisitCount} kunjungan · terakhir ${lastVisitLabel(customer)}`
                              : "Belum pernah berkunjung"}
                        </span>
                      </span>
                      {!reminderView && (
                        <ChevronRight
                          className="size-4 shrink-0 text-muted-foreground"
                          aria-hidden
                        />
                      )}
                    </Link>
                    {reminderView && (
                      <span className="shrink-0 pr-4">
                        <RenewalReminderButton
                          customer={customer}
                          today={today}
                          labelClassName="sr-only"
                        />
                      </span>
                    )}
                  </li>
                ))}
              </ul>

              {(filter === "all" || isMemberFilter(filter)) && pages > 1 && (
                <nav
                  aria-label="Halaman"
                  className="flex items-center justify-between gap-3 border-t px-4 py-3 text-sm md:px-5"
                >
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
        </Card>
      </div>

      <MemberFormSheet
        open={formOpen}
        onOpenChange={setFormOpen}
        onSaved={(customer) => {
          setVersion((value) => value + 1);
          navigate(`/member/${customer.id}`);
        }}
      />
      <BirthdayTemplateDialog open={templateOpen} onOpenChange={setTemplateOpen} />
      <MembershipSettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} />
    </div>
  );
}

/** Tautan kecil di dalam keterangan; daerah sentuhnya diperluas tanpa menggeser baris. */
const noteLink =
  "relative font-semibold text-primary underline-offset-4 after:absolute after:-inset-x-1 after:-inset-y-3 hover:underline";

function ListSkeleton() {
  return (
    <div role="status" aria-label="Memuat member" className="space-y-2.5 p-4 md:p-5">
      {Array.from({ length: 6 }, (_, index) => (
        <Skeleton key={index} className="h-12 w-full" />
      ))}
    </div>
  );
}
