import { useEffect, useEffectEvent } from "react";
import { CheckCheck, CircleAlert, Clock, FlaskConical, MessageCircleX } from "lucide-react";
import { FactCard } from "@/components/metric-panel";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useRequest } from "@/hooks/use-request";
import { loadWhatsapp } from "./api";
import { ConnectionCard } from "./connection-card";
import { MessageHistory } from "./message-history";
import { MessageSettings } from "./message-settings";
import { pollInterval } from "./whatsapp";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
} from "@/components/ui/empty";
import { Card } from "@/components/ui/card";

/** Pesan WhatsApp otomatis: nomor pengirim, jenis pesan, dan riwayat kirim. */
export function WhatsappPage() {
  const request = useRequest("whatsapp", loadWhatsapp);
  const data = request.state.status === "success" ? request.state.data : null;
  const overview = data?.enabled ? data : null;
  const refresh = useEffectEvent(() => request.refresh());
  const interval = overview && pollInterval(overview);

  useEffect(() => {
    if (!interval) return;
    const timer = window.setInterval(() => !document.hidden && refresh(), interval);
    return () => window.clearInterval(timer);
  }, [interval]);

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-6xl space-y-4 px-4 py-5 pb-28 md:space-y-5 md:px-6 md:pb-8">
        {request.state.status === "loading" && (
          <div className="space-y-4" role="status" aria-label="Memuat WhatsApp">
            <div className="grid gap-4 lg:grid-cols-2">
              <Skeleton className="h-72 rounded-xl" />
              <Skeleton className="h-72 rounded-xl" />
            </div>
            <Skeleton className="h-64 rounded-xl" />
          </div>
        )}
        {request.state.status === "error" && (
          <Empty className="border border-solid bg-card shadow-xs">
            <EmptyHeader>
              <EmptyMedia variant="icon" className="text-destructive">
                <CircleAlert />
              </EmptyMedia>
              <EmptyDescription>{request.state.message}</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button onClick={request.retry}>Coba lagi</Button>
            </EmptyContent>
          </Empty>
        )}
        {data && !data.enabled && (
          <p className="rounded-xl border bg-card p-8 text-center text-muted-foreground shadow-xs">
            WhatsApp otomatis belum diaktifkan di server. Kabari pelanggan lewat tombol WhatsApp di
            halaman Reservasi.
          </p>
        )}
        {overview && (
          <>
            {overview.mode === "test" && (
              <Card className="flex flex-row items-start gap-3 px-4 py-3 text-sm shadow-none">
                <FlaskConical className="mt-0.5 size-4 shrink-0 text-info" aria-hidden />
                <p>
                  <span className="font-semibold text-info">Mode uji.</span>{" "}
                  {overview.testNumberCount
                    ? `Pesan hanya dikirim ke ${overview.testNumberCount} nomor uji. Pelanggan lain tidak dikabari.`
                    : "Belum ada nomor uji yang didaftarkan di server, jadi tidak ada pesan yang dikirim."}
                </p>
              </Card>
            )}
            <div className="grid gap-4 md:gap-5 lg:grid-cols-2">
              <ConnectionCard overview={overview} onChanged={request.refresh} />
              <MessageSettings
                key={JSON.stringify(overview.settings)}
                initial={overview.settings}
                onSaved={request.refresh}
              />
            </div>
            <FactCard
              label="Pesan hari ini"
              facts={[
                {
                  label: "Terkirim",
                  value: overview.counts.sentToday,
                  icon: CheckCheck,
                  tone: "green",
                  note: "Hari ini",
                },
                {
                  label: "Menunggu",
                  value: overview.counts.pending,
                  icon: Clock,
                  tone: "blue",
                  note: "Dikirim satu per satu",
                },
                {
                  label: "Gagal",
                  value: overview.counts.failedToday,
                  icon: MessageCircleX,
                  tone: "amber",
                  note: "Hari ini, kabari manual",
                },
              ]}
            />
            <MessageHistory version={JSON.stringify(overview.counts)} onChanged={request.refresh} />
          </>
        )}
      </div>
    </div>
  );
}
