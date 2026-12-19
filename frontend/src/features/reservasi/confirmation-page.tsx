import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { CircleAlert, CircleCheck, CircleX, LoaderCircle } from "lucide-react";
import { PublicFooter, PublicHeader, publicWidth } from "@/components/layout/public-layout";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { FormFailure } from "@/features/menu/form-parts";
import { useRequest } from "@/hooks/use-request";
import { errorMessage, isConflict } from "@/lib/errors";
import salon from "@/salon.json";
import type { AppointmentConfirmation } from "@/types/api";
import { loadConfirmation, sendConfirmation } from "./api";
import { dayLabel, timeLabel } from "./appointment";

/**
 * Dibuka pelanggan dari pesan WhatsApp. Konfirmasi baru tercatat setelah tombolnya ditekan, karena
 * WhatsApp sendiri juga membuka tautan untuk membuat pratinjau.
 */
export function ConfirmationPage() {
  const { token = "" } = useParams();
  const { state, retry } = useRequest(`konfirmasi-${token}`, (signal) =>
    loadConfirmation(token, signal),
  );
  useEffect(() => {
    document.title = "Konfirmasi reservasi | Salon Muslimah Shafwah";
  }, []);
  return (
    <div className="public-site flex min-h-dvh flex-col bg-background">
      <PublicHeader />
      <main className={`${publicWidth} flex-1 py-8 md:py-14`}>
        <div className="mx-auto max-w-xl">
          {state.status === "loading" && (
            <Skeleton className="h-96 rounded-xl" role="status" aria-label="Memuat reservasi" />
          )}
          {state.status === "error" && (
            <Card className="items-start gap-4 p-6 shadow-xs sm:p-8">
              <CircleAlert className="size-8 text-destructive" aria-hidden />
              <h1 className="text-2xl font-semibold tracking-tight">Reservasi belum bisa dibuka</h1>
              <p className="text-muted-foreground">{state.message}</p>
              <div className="flex flex-wrap gap-3">
                <Button onClick={retry}>Coba lagi</Button>
                <SalonWhatsapp />
              </div>
            </Card>
          )}
          {state.status === "success" && (
            <Details token={token} initial={state.data} onChanged={retry} />
          )}
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}

function SalonWhatsapp({ code }: { code?: string }) {
  const text = code ? `?text=${encodeURIComponent(`Halo, saya mau tanya reservasi ${code}.`)}` : "";
  return (
    <Button variant="outline" asChild>
      <a href={`https://wa.me/${salon.phone.slice(1)}${text}`} target="_blank" rel="noreferrer">
        Hubungi salon
      </a>
    </Button>
  );
}

function Details({
  token,
  initial,
  onChanged,
}: {
  token: string;
  initial: AppointmentConfirmation;
  /** Status berubah sejak halaman dibuka, jadi muat ulang. */
  onChanged: () => void;
}) {
  const [data, setData] = useState(initial);
  const [sending, setSending] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const cancelled = data.status === "CANCELLED";
  const done = data.status === "DONE";
  const waiting = !cancelled && !done && !data.confirmed;

  async function confirm() {
    setFailure(null);
    setSending(true);
    try {
      setData(await sendConfirmation(token));
      window.scrollTo({ top: 0 });
    } catch (caught) {
      if (isConflict(caught)) return onChanged();
      setFailure(errorMessage(caught, "Konfirmasi gagal dikirim. Silakan coba lagi."));
    } finally {
      setSending(false);
    }
  }

  const title = cancelled
    ? "Reservasi sudah dibatalkan"
    : done
      ? "Reservasi sudah selesai"
      : data.confirmed
        ? "Terima kasih sudah konfirmasi"
        : `${data.firstName}, jadi datang?`;
  const text = cancelled
    ? "Jadwal ini sudah tidak berlaku. Anda bisa memilih jadwal lain."
    : done
      ? "Terima kasih sudah datang ke salon kami."
      : data.confirmed
        ? data.status === "CONFIRMED"
          ? "Jadwal Anda sudah pasti. Sampai bertemu di salon."
          : "Admin akan mengabari lewat WhatsApp setelah jadwalnya pasti."
        : "Cek jadwalnya, lalu tekan tombol di bawah supaya reservasi tidak batal otomatis.";

  return (
    <Card className="gap-0 overflow-hidden py-0 shadow-xs">
      <div className="border-b px-6 py-7 sm:px-8" role="status">
        {cancelled && <CircleX className="mb-4 size-8 text-destructive" aria-hidden />}
        {!cancelled && !waiting && <CircleCheck className="mb-4 size-8 text-success" aria-hidden />}
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-2 max-w-[46ch] text-muted-foreground">{text}</p>
      </div>
      <dl className="divide-y px-6 py-2 text-sm sm:px-8">
        <Row label="Kode reservasi">{data.code}</Row>
        <Row label="Jadwal">
          {dayLabel(data.date)}
          <br />
          pukul {timeLabel(data.time)}
        </Row>
        <Row label="Perawatan">
          {data.items.map((item) => (
            <span key={item} className="block">
              {item}
            </span>
          ))}
        </Row>
        <Row label="Stylist">{data.staff ?? "Bebas"}</Row>
      </dl>
      <div className="space-y-3 border-t px-6 py-5 sm:px-8">
        <FormFailure message={failure} />
        {waiting && (
          <Button size="pos" className="w-full" onClick={() => void confirm()} disabled={sending}>
            {sending && <LoaderCircle className="animate-spin" aria-hidden />}
            Ya, saya akan datang
          </Button>
        )}
        <div className="flex flex-wrap items-center gap-3">
          {cancelled && (
            <Button asChild>
              <Link to="/janji-temu">Pilih jadwal lain</Link>
            </Button>
          )}
          {!done && <SalonWhatsapp code={data.code} />}
          {waiting && (
            <p className="text-sm text-muted-foreground">
              Mau ganti jadwal atau batal? Kabari kami.
            </p>
          )}
        </div>
      </div>
    </Card>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-medium">{children}</dd>
    </div>
  );
}
