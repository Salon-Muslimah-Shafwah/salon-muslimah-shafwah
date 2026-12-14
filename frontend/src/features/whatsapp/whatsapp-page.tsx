import { useEffect, useEffectEvent } from "react";
import { CheckCheck, CircleAlert, Clock, FlaskConical, MessageCircleX } from "lucide-react";
import { StatCard } from "@/components/stat-card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useRequest } from "@/hooks/use-request";
import { loadWhatsapp } from "./api";
import { ConnectionCard } from "./connection-card";
import { MessageHistory } from "./message-history";
import { MessageSettings } from "./message-settings";
import { pollInterval } from "./whatsapp";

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
          <div className="flex flex-col items-center gap-3 rounded-xl border bg-card p-8 text-center shadow-card">
            <CircleAlert className="size-8 text-destructive" aria-hidden />
            <p className="text-muted-foreground">{request.state.message}</p>
            <Button onClick={request.retry}>Coba lagi</Button>
          </div>
        )}
        {data && !data.enabled && (
          <p className="rounded-xl border bg-card p-8 text-center text-muted-foreground shadow-card">
            WhatsApp otomatis belum diaktifkan di server. Kabari pelanggan lewat tombol WhatsApp di
            halaman Reservasi.
          </p>
        )}
        {overview && (
          <>
            {overview.mode === "test" && (
              <div className="flex items-start gap-3 rounded-xl border border-info/30 bg-tone-blue-soft px-4 py-3 text-sm">
                <FlaskConical className="mt-0.5 size-4 shrink-0 text-info" aria-hidden />
                <p>
                  <span className="font-semibold text-info">Mode uji.</span>{" "}
                  {overview.testNumberCount
                    ? `Pesan hanya dikirim ke ${overview.testNumberCount} nomor uji. Pelanggan lain tidak dikabari.`
                    : "Belum ada nomor uji yang didaftarkan di server, jadi tidak ada pesan yang dikirim."}
                </p>
              </div>
            )}
            <div className="grid gap-4 md:gap-5 lg:grid-cols-2">
              <ConnectionCard overview={overview} onChanged={request.refresh} />
              <MessageSettings
                key={JSON.stringify(overview.settings)}
                initial={overview.settings}
                onSaved={request.refresh}
              />
            </div>
            <section aria-label="Pesan hari ini" className="grid grid-cols-2 gap-4 md:grid-cols-3">
              <StatCard
                label="Terkirim"
                value={overview.counts.sentToday}
                icon={CheckCheck}
                tone="green"
                footer="Hari ini"
              />
              <StatCard
                label="Menunggu"
                value={overview.counts.pending}
                icon={Clock}
                tone="amber"
                footer="Dikirim satu per satu"
              />
              <StatCard
                label="Gagal"
                value={overview.counts.failedToday}
                icon={MessageCircleX}
                tone="pink"
                footer="Hari ini, kabari manual"
                className="max-md:col-span-2"
              />
            </section>
            <MessageHistory version={JSON.stringify(overview.counts)} onChanged={request.refresh} />
          </>
        )}
      </div>
    </div>
  );
}
