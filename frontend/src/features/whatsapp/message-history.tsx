import { useState } from "react";
import { ChevronLeft, ChevronRight, CircleAlert, MessageCircle, RotateCw } from "lucide-react";
import { toast } from "sonner";
import { IconBadge } from "@/components/stat-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useRequest } from "@/hooks/use-request";
import { errorMessage } from "@/lib/errors";
import { maskPhone } from "@/lib/format";
import type { Id, WhatsappHistoryItem } from "@/types/api";
import { HISTORY_LIMIT, loadHistory, retryMessage, type HistoryFilter } from "./api";
import { KIND_LABEL, MESSAGE_BADGE, MESSAGE_LABEL, messageTime } from "./whatsapp";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card } from "@/components/ui/card";

const FILTERS: { value: HistoryFilter; label: string }[] = [
  { value: "ALL", label: "Semua" },
  { value: "PENDING", label: "Menunggu" },
  { value: "SENT", label: "Terkirim" },
  { value: "FAILED", label: "Gagal" },
  { value: "SKIPPED", label: "Tidak dikirim" },
];

/** Riwayat pesan, terbaru dulu. `version` berubah saat status dimuat ulang. */
export function MessageHistory({ version, onChanged }: { version: string; onChanged: () => void }) {
  const [filter, setFilter] = useState<HistoryFilter>("ALL");
  const [page, setPage] = useState(1);
  const [busyId, setBusyId] = useState<Id | null>(null);
  const history = useRequest(`wa-riwayat-${filter}-${page}`, (signal) =>
    loadHistory(filter, page, signal),
  );
  // Muat ulang diam-diam (tanpa kerangka abu-abu) ketika jumlah pesan berubah.
  const [seen, setSeen] = useState(version);
  if (seen !== version) {
    setSeen(version);
    history.refresh();
  }
  const data = history.state.status === "success" ? history.state.data : null;
  const pages = data ? Math.max(1, Math.ceil(data.total / HISTORY_LIMIT)) : 1;

  async function retry(item: WhatsappHistoryItem) {
    setBusyId(item.id);
    try {
      await retryMessage(item.id);
      toast.success("Pesan masuk antrean lagi");
      history.refresh();
      onChanged();
    } catch (caught) {
      toast.error(errorMessage(caught, "Pesan gagal dikirim ulang."));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <Card
      role="region"
      aria-labelledby="wa-history"
      className="py-0 gap-0 min-w-0 overflow-hidden shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3 md:px-5">
        <h2 id="wa-history" className="font-semibold">
          Riwayat pesan
        </h2>
        <Tabs
          value={filter}
          onValueChange={(value) => {
            setFilter(value as HistoryFilter);
            setPage(1);
          }}
          className="min-w-0"
        >
          <TabsList
            aria-label="Saring riwayat"
            className="max-w-full justify-start overflow-x-auto scrollbar-none"
          >
            {FILTERS.map(({ value, label }) => (
              <TabsTrigger key={value} value={value} className="flex-none">
                {label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>

      {history.state.status === "loading" && (
        <div className="space-y-3 p-5" role="status" aria-label="Memuat riwayat">
          <Skeleton className="h-16" />
          <Skeleton className="h-16" />
          <Skeleton className="h-16" />
        </div>
      )}
      {history.state.status === "error" && (
        <div className="flex flex-col items-center gap-3 p-8 text-center">
          <CircleAlert className="size-8 text-destructive" aria-hidden />
          <p className="text-muted-foreground">{history.state.message}</p>
          <Button onClick={history.retry}>Coba lagi</Button>
        </div>
      )}
      {data && !data.data.length && (
        <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
          <IconBadge icon={MessageCircle} tone="green" />
          <p className="max-w-sm text-sm text-muted-foreground">
            {filter === "ALL"
              ? "Belum ada pesan. Pesan muncul di sini setelah reservasi dikonfirmasi, ditolak, atau diubah."
              : "Tidak ada pesan dengan status ini."}
          </p>
        </div>
      )}
      {data && data.data.length > 0 && (
        <ul className="divide-y">
          {data.data.map((item) => (
            <li
              key={item.id}
              className="grid gap-x-4 gap-y-2 px-4 py-3.5 md:grid-cols-[minmax(0,1fr)_auto] md:px-5"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <Badge variant={MESSAGE_BADGE[item.status]}>{MESSAGE_LABEL[item.status]}</Badge>
                  <span className="text-sm font-medium">{KIND_LABEL[item.kind]}</span>
                </div>
                <p className="truncate text-sm text-muted-foreground tabular">
                  {[item.customerName, maskPhone(item.phoneNumber), messageTime(item.at)]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                <p className="text-sm break-words">{item.body}</p>
                {item.reason && (
                  <p
                    className={
                      item.status === "FAILED"
                        ? "text-sm text-destructive"
                        : "text-sm text-muted-foreground"
                    }
                  >
                    {item.reason}
                  </p>
                )}
              </div>
              {(item.status === "FAILED" || item.status === "SKIPPED") && (
                <Button
                  variant="outline"
                  className="justify-self-start md:self-center"
                  disabled={busyId === item.id}
                  aria-label={`Kirim ulang ke ${item.customerName ?? maskPhone(item.phoneNumber)}`}
                  onClick={() => void retry(item)}
                >
                  <RotateCw />
                  Kirim Ulang
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {data && pages > 1 && (
        <div className="flex items-center justify-between gap-3 border-t px-4 py-3 md:px-5">
          <p className="text-sm text-muted-foreground tabular">
            Halaman {page} dari {pages}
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
        </div>
      )}
    </Card>
  );
}
