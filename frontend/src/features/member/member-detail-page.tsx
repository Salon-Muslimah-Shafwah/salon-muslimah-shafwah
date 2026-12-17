import { useMemo, useState, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router";
import {
  Cake,
  CalendarCheck,
  ChartColumn,
  ChevronRight,
  CircleAlert,
  Clock,
  MapPin,
  Pencil,
  Phone,
  ShoppingBag,
  Ticket,
  Wallet,
} from "lucide-react";
import { FactCard } from "@/components/metric-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/user-avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { paymentLabel } from "@/features/kasir/payment";
import { saleDateParts } from "@/features/kasir/receipt";
import {
  shortVoucherCode,
  toAppliedVoucher,
  voucherLastDay,
  voucherValueLabel,
} from "@/features/kasir/voucher";
import { useRequest } from "@/hooks/use-request";
import { formatDate, formatRupiah } from "@/lib/format";
import { formatPhone } from "@/lib/phone";
import { cn } from "@/lib/utils";
import type { MemberVoucher } from "@/types/api";
import { customerHistory, customerVouchers, getCustomer } from "./api";
import { formatBirthday, todayJakarta } from "./birthday";
import { HabitsCard } from "./habits-card";
import { groupVisits, memberStats } from "./history";
import { MemberFormSheet } from "./member-form";
import { MembershipCard } from "./membership-card";
import { isMember } from "./membership";
import { MembershipBadge } from "./membership-badge";
import { SegmentBadge } from "./segment-badge";
import { BirthdayBadge, lastVisitLabel } from "./member-list-page";
import { SegmentNote } from "./segment-note";
import { useMemberSegment } from "./use-segments";

export function MemberDetailPage() {
  const { id = "" } = useParams();
  const [version, setVersion] = useState(0);
  const { state, retry } = useRequest(`member-${id}-${version}`, async (signal) => {
    const [customer, history, vouchers] = await Promise.all([
      getCustomer(id, signal),
      customerHistory(id, signal),
      customerVouchers(id, signal),
    ]);
    return { customer, history, vouchers };
  });

  if (state.status === "loading") return <DetailSkeleton />;
  if (state.status === "error")
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 p-6 text-center">
        <CircleAlert className="size-8 text-destructive" aria-hidden />
        <p className="max-w-sm text-muted-foreground">
          {state.message === "Data tidak ditemukan." ? "Pelanggan tidak ditemukan." : state.message}
        </p>
        <div className="flex gap-2">
          <Button variant="outline" asChild>
            <Link to="/member">Kembali ke Member</Link>
          </Button>
          {state.message !== "Data tidak ditemukan." && <Button onClick={retry}>Coba lagi</Button>}
        </div>
      </div>
    );
  return <MemberDetail {...state.data} onChanged={() => setVersion((value) => value + 1)} />;
}

/** Riwayat panjang ditampilkan bertahap. */
const VISITS_STEP = 10;

function MemberDetail({
  customer,
  history,
  vouchers,
  onChanged,
}: {
  customer: Awaited<ReturnType<typeof getCustomer>>;
  history: Awaited<ReturnType<typeof customerHistory>>;
  vouchers: MemberVoucher[];
  onChanged: () => void;
}) {
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [shown, setShown] = useState(VISITS_STEP);
  const today = todayJakarta();
  const visits = useMemo(() => groupVisits(history.items), [history.items]);
  const stats = useMemo(() => memberStats(visits), [visits]);
  const startTransaction = () => navigate("/kasir", { state: { customerId: customer.id } });
  const segment = useMemberSegment(customer.id);

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-6xl space-y-5 px-4 py-5 pb-28 md:px-6 md:pb-8">
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-1.5 text-sm text-muted-foreground"
        >
          <Link
            to="/member"
            className="-my-3 inline-flex min-h-11 items-center hover:text-foreground"
          >
            Pelanggan
          </Link>
          <ChevronRight className="size-3.5" aria-hidden />
          <span className="truncate text-foreground">{customer.name}</span>
        </nav>

        <section className="rounded-2xl border bg-card shadow-card">
          <div className="flex flex-col gap-4 p-4 md:flex-row md:items-center md:p-6">
            <UserAvatar name={customer.name} size="lg" className="hidden sm:inline-flex" />
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <h2 className="text-2xl font-bold tracking-tight">{customer.name}</h2>
                {isMember(customer) ? (
                  <MembershipBadge customer={customer} today={today} />
                ) : (
                  <Badge variant="secondary">Pelanggan</Badge>
                )}
                {segment.member && (
                  <SegmentBadge
                    segment={segment.member.segment}
                    member={segment.member}
                    lookbackDays={segment.lookbackDays}
                  />
                )}
                <BirthdayBadge customer={customer} today={today} />
              </div>
              <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                <span className="flex items-center gap-1.5 tabular">
                  <Phone className="size-3.5" aria-hidden />
                  {formatPhone(customer.phoneNumber)}
                </span>
                <span className="flex items-center gap-1.5">
                  <MapPin className="size-3.5" aria-hidden />
                  {customer.address || "—"}
                </span>
                <span className="flex items-center gap-1.5">
                  <Cake className="size-3.5" aria-hidden />
                  {customer.birthDate
                    ? formatBirthday(customer.birthDate, true)
                    : "Tanggal lahir belum diisi"}
                </span>
              </p>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setEditing(true)}>
                <Pencil />
                Edit Data
              </Button>
              <Button className="hidden md:flex" onClick={startTransaction}>
                <ShoppingBag />
                Buat Transaksi
              </Button>
            </div>
          </div>
          <FactCard
            bare
            label="Statistik pelanggan"
            className="border-t"
            facts={[
              {
                label: "Total kunjungan",
                value: customer.totalVisitCount,
                icon: CalendarCheck,
                tone: "green",
              },
              {
                label: "Total belanja",
                value: formatRupiah(stats.totalSpent),
                icon: Wallet,
                tone: "blue",
              },
              {
                label: "Rata-rata per kunjungan",
                value: formatRupiah(stats.average),
                icon: ChartColumn,
                tone: "amber",
              },
              {
                label: "Kunjungan terakhir",
                value: lastVisitLabel(customer),
                icon: Clock,
                tone: "violet",
              },
            ]}
          />
        </section>

        {!history.complete && (
          <p className="text-xs text-muted-foreground">
            Statistik dihitung dari {history.items.length} item terbaru dari {history.total}.
          </p>
        )}

        {segment.member && (
          <SegmentNote member={segment.member} lookbackDays={segment.lookbackDays} />
        )}

        <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
          <section
            aria-labelledby="history-title"
            className="rounded-xl border bg-card shadow-card"
          >
            <h3
              id="history-title"
              className="border-b px-5 py-4 text-lg leading-tight font-semibold"
            >
              Riwayat Kunjungan
            </h3>
            {visits.length ? (
              <ol className="divide-y">
                {visits.slice(0, shown).map((visit) => {
                  const { date, time } = saleDateParts(visit.date);
                  return (
                    <li key={visit.transactionId} className="space-y-2 px-5 py-4">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <p className="font-medium">
                          {formatDate(visit.date)}
                          <span className="ml-2 text-xs font-normal text-muted-foreground tabular">
                            {visit.number} · {time}
                          </span>
                        </p>
                        <p className="font-semibold tabular">{formatRupiah(visit.total)}</p>
                      </div>
                      <ul className="space-y-0.5 text-sm text-muted-foreground">
                        {visit.items.map((item) => (
                          <li key={item.id}>
                            {item.title} – <span className="text-foreground">{item.staffName}</span>
                          </li>
                        ))}
                      </ul>
                      <p className="flex flex-wrap gap-2">
                        <Badge variant="secondary">{paymentLabel(visit.method)}</Badge>
                        {visit.source && <Badge variant="info">{visit.source}</Badge>}
                        {visit.discount > 0 && (
                          <Badge variant="birthday">Voucher − {formatRupiah(visit.discount)}</Badge>
                        )}
                        <span className="sr-only">Tanggal {date}</span>
                      </p>
                    </li>
                  );
                })}
                {visits.length > shown && (
                  <li className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                    <span className="text-sm text-muted-foreground tabular">
                      {shown} dari {visits.length} kunjungan
                    </span>
                    <Button variant="outline" onClick={() => setShown(shown + VISITS_STEP)}>
                      Tampilkan lagi
                    </Button>
                  </li>
                )}
              </ol>
            ) : (
              <p className="px-5 py-10 text-center text-muted-foreground">
                Belum ada riwayat kunjungan.
              </p>
            )}
          </section>

          <div className="space-y-5 self-start">
            <MembershipCard customer={customer} onChanged={onChanged} />
            <HabitsCard visits={visits} />
            <SideCard title="Menu Favorit">
              <RankList items={stats.favoriteMenus} unit="x" empty="Belum ada data." />
            </SideCard>
            <SideCard title="Stylist Langganan">
              <RankList items={stats.favoriteStylists} unit=" kunjungan" empty="Belum ada data." />
            </SideCard>
            <SideCard title="Voucher">
              {vouchers.length ? (
                <ul className="space-y-3">
                  {vouchers.map((voucher) => (
                    <VoucherRow key={voucher.id} voucher={voucher} />
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">Belum ada voucher.</p>
              )}
            </SideCard>
          </div>
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-[calc(64px+env(safe-area-inset-bottom))] z-20 border-t bg-card px-4 py-3 md:hidden">
        <Button size="pos" className="w-full" onClick={startTransaction}>
          <ShoppingBag />
          Buat Transaksi
        </Button>
      </div>

      <MemberFormSheet
        open={editing}
        onOpenChange={setEditing}
        customer={customer}
        onSaved={onChanged}
      />
    </div>
  );
}

/** Satu bagian di panel samping (Menu Favorit, Stylist Langganan, Voucher). */
function SideCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border bg-card shadow-card">
      <h3 className="border-b px-5 py-3.5 text-base font-semibold">{title}</h3>
      <div className="p-5">{children}</div>
    </section>
  );
}

function RankList({
  items,
  unit,
  empty,
}: {
  items: { name: string; count: number }[];
  unit: string;
  empty: string;
}) {
  if (!items.length) return <p className="text-sm text-muted-foreground">{empty}</p>;
  const max = items[0].count;
  // Bar baru berarti kalau ada pembanding: satu item cukup nama + jumlah.
  const bars = items.length > 1;
  return (
    <ul className="space-y-3">
      {items.map((item) => (
        <li key={item.name} className="space-y-1">
          <p className="flex justify-between gap-2 text-sm">
            <span className="truncate">{item.name}</span>
            <span className="shrink-0 text-muted-foreground tabular">
              {item.count}
              {unit}
            </span>
          </p>
          {bars && (
            <span className="block h-2 rounded-full bg-muted">
              <span
                className="block h-full rounded-full bg-primary"
                style={{ width: `${(item.count / max) * 100}%` }}
              />
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

const statusLabel = { ACTIVE: "Aktif", USED: "Terpakai", EXPIRED: "Kedaluwarsa" } as const;

function VoucherRow({ voucher }: { voucher: MemberVoucher }) {
  const applied = toAppliedVoucher(voucher);
  const active = voucher.status === "ACTIVE";
  return (
    <li className={cn("flex items-start gap-3 text-sm", !active && "opacity-70")}>
      <Ticket
        className={cn(
          "mt-0.5 size-4 shrink-0",
          active ? "text-brand-pink" : "text-muted-foreground",
        )}
        aria-hidden
      />
      <span className="min-w-0 flex-1">
        <span className="block font-medium">
          {voucher.snapshotName ?? "Voucher"}
          {applied && ` · ${voucherValueLabel(applied)}`}
        </span>
        <span className="block text-xs text-muted-foreground tabular">
          #{shortVoucherCode(voucher.code)} ·{" "}
          {active
            ? `berlaku s/d ${formatDate(voucherLastDay(voucher.expiresAt))}`
            : statusLabel[voucher.status]}
        </span>
      </span>
      <Badge variant={active ? "birthday" : "secondary"} className="shrink-0">
        {statusLabel[voucher.status]}
      </Badge>
    </li>
  );
}

function DetailSkeleton() {
  return (
    <div
      role="status"
      aria-label="Memuat member"
      className="mx-auto max-w-6xl space-y-5 px-4 py-5 md:px-6"
    >
      <Skeleton className="h-4 w-40" />
      <Skeleton className="h-56 w-full rounded-2xl" />
      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <Skeleton className="h-80 rounded-xl" />
        <Skeleton className="h-80 rounded-xl" />
      </div>
    </div>
  );
}
