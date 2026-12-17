import { useState } from "react";
import { Link } from "react-router";
import { ChevronLeft, ChevronRight, CircleAlert, Tags } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { DashboardCard, EmptyNote } from "@/features/dashboard/dashboard-card";
import { receiptNumber } from "@/features/kasir/receipt";
import type { RequestState } from "@/hooks/use-request";
import { formatDate, formatRupiah } from "@/lib/format";
import type { CommissionItem, CommissionReport } from "@/types/api";
import { itemTime, reviewItems, tarifLabel } from "./commission";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const PAGE_SIZE = 10;

function ItemNumber({ item }: { item: CommissionItem }) {
  return <>{receiptNumber({ id: item.transaksiId, date: item.tanggal })}</>;
}

/**
 * Detail item yang dikerjakan satu stylist, terbaru dulu, 10 per halaman.
 * Mode "Perlu review" hanya menampilkan item dari menu tanpa tarif (ditahan Rp 0).
 */
export function StylistItems({
  state,
  onRetry,
  reviewOnly,
  onReviewOnly,
  id,
  className,
}: {
  state: RequestState<CommissionReport | null>;
  onRetry: () => void;
  reviewOnly: boolean;
  onReviewOnly: (review: boolean) => void;
  id?: string;
  className?: string;
}) {
  const [page, setPage] = useState(1);
  const all = state.status === "success" ? (state.data?.items ?? []) : [];
  const review = reviewItems(all);
  const items = reviewOnly ? review : all;
  const pages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const first = (current - 1) * PAGE_SIZE;
  const rows = items.slice(first, first + PAGE_SIZE);
  const showFilter = state.status === "success" && (review.length > 0 || reviewOnly);

  return (
    <DashboardCard
      id={id}
      title="Detail transaksi"
      description={
        state.status === "success"
          ? `${items.length} item${reviewOnly ? " perlu review" : ""} · terbaru di atas`
          : "Memuat item…"
      }
      action={
        showFilter && (
          <Tabs
            value={reviewOnly ? "review" : "semua"}
            onValueChange={(value) => onReviewOnly(value === "review")}
          >
            <TabsList aria-label="Saring item">
              <TabsTrigger value="semua">Semua</TabsTrigger>
              <TabsTrigger value="review">Perlu review ({review.length})</TabsTrigger>
            </TabsList>
          </Tabs>
        )
      }
      className={className}
    >
      {state.status === "success" && reviewOnly && review.length > 0 && (
        <p className="mb-4 flex items-start gap-2 rounded-lg border bg-card px-3 py-2 text-xs text-foreground md:mb-5">
          <Tags className="mt-0.5 size-3.5 shrink-0 text-warning" aria-hidden />
          <span>
            Isi tarif menunya di{" "}
            <Link
              to="/menu"
              className="font-semibold text-primary underline-offset-4 hover:underline"
            >
              Menu &amp; Harga
            </Link>
            ; item ini otomatis ikut tarif baru.
          </span>
        </p>
      )}
      {state.status === "loading" && (
        <div className="space-y-2" aria-label="Memuat detail transaksi">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-11 w-full rounded-lg" />
          ))}
        </div>
      )}
      {state.status === "error" && (
        <div className="flex flex-col items-center gap-3 py-6 text-center">
          <CircleAlert className="size-6 text-danger" aria-hidden />
          <p className="text-sm">Detail gagal dimuat. {state.message}</p>
          <Button variant="outline" onClick={onRetry}>
            Coba lagi
          </Button>
        </div>
      )}
      {state.status === "success" && items.length === 0 && !reviewOnly && (
        <EmptyNote>Belum ada item pada periode ini.</EmptyNote>
      )}
      {state.status === "success" && items.length === 0 && reviewOnly && (
        <div className="flex flex-col items-center gap-3 py-4 text-center">
          <EmptyNote>Tidak ada item perlu review untuk stylist ini.</EmptyNote>
          <Button variant="outline" onClick={() => onReviewOnly(false)}>
            Tampilkan semua
          </Button>
        </div>
      )}
      {rows.length > 0 && (
        <>
          <div className="-mx-4 -mt-4 hidden md:-mx-5 md:-mt-5 md:block">
            <Table className="w-full text-sm [&_td]:whitespace-normal [&_th]:whitespace-normal">
              <TableHeader className="border-b text-left text-muted-foreground">
                <TableRow>
                  <TableHead className="px-4 py-2.5 font-medium md:pl-5">Tanggal</TableHead>
                  <TableHead className="px-3 py-2.5 font-medium">Menu</TableHead>
                  <TableHead className="px-3 py-2.5 text-right font-medium">Harga</TableHead>
                  <TableHead className="px-3 py-2.5 text-right font-medium">Tarif</TableHead>
                  <TableHead className="px-4 py-2.5 text-right font-medium md:pr-5">
                    Komisi
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="px-4 py-2.5 whitespace-nowrap md:pl-5">
                      <span className="block tabular">
                        {formatDate(item.tanggal.slice(0, 10))} · {itemTime(item.tanggal)}
                      </span>
                      <span className="block text-xs text-muted-foreground tabular">
                        <ItemNumber item={item} />
                      </span>
                    </TableCell>
                    <TableCell className="px-3 py-2.5">
                      <span className="block leading-snug">{item.menu}</span>
                      {item.persen === null && (
                        <Badge variant="warning" className="mt-1">
                          Perlu review
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="px-3 py-2.5 text-right tabular">
                      {formatRupiah(item.harga)}
                    </TableCell>
                    <TableCell className="px-3 py-2.5 text-right text-muted-foreground tabular">
                      {tarifLabel(item.persen, item.persen)}
                    </TableCell>
                    <TableCell className="px-4 py-2.5 text-right font-semibold tabular md:pr-5">
                      {formatRupiah(item.komisi)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <ul className="-mx-4 -mt-4 divide-y md:hidden">
            {rows.map((item) => (
              <li key={item.id} className="flex items-start gap-3 px-4 py-3">
                <span className="min-w-0 flex-1 leading-tight">
                  <span className="block truncate font-medium">{item.menu}</span>
                  <span className="mt-1 block text-xs text-muted-foreground tabular">
                    {formatDate(item.tanggal.slice(0, 10))} · {itemTime(item.tanggal)}
                  </span>
                  <span className="block text-xs whitespace-nowrap text-muted-foreground tabular">
                    <ItemNumber item={item} />
                  </span>
                  {item.persen === null && (
                    <Badge variant="warning" className="mt-1.5">
                      Perlu review
                    </Badge>
                  )}
                </span>
                <span className="shrink-0 text-right leading-tight">
                  <span className="block font-semibold tabular">{formatRupiah(item.komisi)}</span>
                  <span className="mt-1 block text-xs text-muted-foreground tabular">
                    {formatRupiah(item.harga)} · {tarifLabel(item.persen, item.persen)}
                  </span>
                </span>
              </li>
            ))}
          </ul>

          {pages > 1 && (
            <nav
              aria-label="Halaman detail transaksi"
              className="-mx-4 -mb-4 flex items-center justify-between gap-3 border-t px-4 py-3 text-sm md:-mx-5 md:-mb-5 md:px-5"
            >
              <p className="text-muted-foreground tabular">
                {first + 1}–{Math.min(first + PAGE_SIZE, items.length)} dari {items.length}
              </p>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="Halaman sebelumnya"
                  disabled={current <= 1}
                  onClick={() => setPage(current - 1)}
                >
                  <ChevronLeft />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="Halaman berikutnya"
                  disabled={current >= pages}
                  onClick={() => setPage(current + 1)}
                >
                  <ChevronRight />
                </Button>
              </div>
            </nav>
          )}
        </>
      )}
    </DashboardCard>
  );
}
