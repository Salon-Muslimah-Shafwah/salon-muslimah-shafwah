import { useEffect, useState, type FormEvent } from "react";
import { LoaderCircle, QrCode, RefreshCw, Send, Smartphone, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { PhoneInput } from "@/components/phone-input";
import { ResponsiveDialog } from "@/components/responsive-dialog";
import { IconBadge } from "@/components/stat-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { FieldError } from "@/features/menu/form-parts";
import { errorMessage } from "@/lib/errors";
import { formatPhone } from "@/lib/phone";
import type { WhatsappOverview, WhatsappState } from "@/types/api";
import { connectWhatsapp, disconnectWhatsapp, loadQr, sendTestMessage } from "./api";
import { messageTime } from "./whatsapp";

const STATE: Record<
  WhatsappState,
  { label: string; badge: "success" | "warning" | "danger" | "secondary" }
> = {
  CONNECTED: { label: "Terhubung", badge: "success" },
  SCAN: { label: "Menunggu scan", badge: "warning" },
  STARTING: { label: "Menyiapkan", badge: "warning" },
  PASSKEY: { label: "Perlu passkey", badge: "warning" },
  DISCONNECTED: { label: "Belum terhubung", badge: "secondary" },
  FAILED: { label: "Belum terhubung", badge: "secondary" },
  UNREACHABLE: { label: "Gateway mati", badge: "danger" },
};

/** Nomor yang login, QR untuk menghubungkan, Ganti Nomor, dan Kirim Pesan Uji. */
export function ConnectionCard({
  overview,
  onChanged,
}: {
  overview: WhatsappOverview;
  onChanged: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [replacing, setReplacing] = useState(false);
  const { state, restriction } = overview;
  const status = restriction
    ? { label: "Dibatasi WhatsApp", badge: "danger" as const }
    : STATE[state];

  async function connect() {
    setBusy(true);
    try {
      await connectWhatsapp();
      onChanged();
    } catch (caught) {
      toast.error(errorMessage(caught, "WhatsApp gagal dihubungkan."));
    } finally {
      setBusy(false);
    }
  }

  async function replace() {
    setBusy(true);
    try {
      await disconnectWhatsapp();
      await connectWhatsapp();
      setReplacing(false);
      onChanged();
    } catch (caught) {
      toast.error(errorMessage(caught, "Nomor gagal diganti."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      aria-labelledby="wa-connection"
      className="flex min-w-0 flex-col gap-4 rounded-xl border bg-card p-4 shadow-card md:p-5"
    >
      <div className="flex items-start gap-3">
        <IconBadge icon={Smartphone} tone={state === "CONNECTED" ? "green" : "amber"} />
        <div className="min-w-0 flex-1">
          <h2 id="wa-connection" className="font-semibold">
            Nomor pengirim
          </h2>
          <p className="text-sm break-words text-muted-foreground tabular">
            {state === "CONNECTED"
              ? [overview.phone && formatPhone(overview.phone), overview.name]
                  .filter(Boolean)
                  .join(" · ") || "Nomor sudah login"
              : "Belum ada nomor yang login"}
          </p>
        </div>
        <span role="status">
          <Badge variant={status.badge}>{status.label}</Badge>
        </span>
      </div>

      {restriction && (
        <div className="flex items-start gap-2 rounded-lg bg-destructive/10 px-3 py-2.5 text-sm text-destructive">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          <p>
            WhatsApp membatasi nomor ini
            {restriction.until && ` sampai ${messageTime(restriction.until)}`}, jadi pesan otomatis
            berhenti dulu. Jangan scan ulang. Kabari pelanggan lewat tombol WhatsApp di halaman
            Reservasi.
          </p>
        </div>
      )}

      {state === "CONNECTED" && (
        <>
          {!restriction && <TestForm onSent={onChanged} />}
          <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t pt-4">
            <p className="max-w-sm text-sm text-muted-foreground">
              HP dengan nomor ini tetap bisa dipakai seperti biasa.
            </p>
            <Button variant="outline" disabled={busy} onClick={() => setReplacing(true)}>
              <RefreshCw />
              Ganti Nomor
            </Button>
          </div>
        </>
      )}

      {(state === "SCAN" || state === "STARTING") && <ScanQr ready={state === "SCAN"} />}

      {state === "PASSKEY" && (
        <div className="space-y-3 text-sm">
          <p>
            Nomor ini dilindungi passkey, yang belum bisa diproses dari halaman ini. Hapus passkey
            di HP lewat WhatsApp → Setelan → Akun, lalu ulangi scan.
          </p>
          <Button variant="outline" disabled={busy} onClick={() => void replace()}>
            <QrCode />
            Ulangi scan
          </Button>
        </div>
      )}

      {(state === "DISCONNECTED" || state === "FAILED") && (
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Hubungkan nomor salon dengan scan QR, sama seperti WhatsApp Web. QR berlaku sekitar dua
            menit.
          </p>
          <Button
            size="pos"
            className="w-full sm:w-auto"
            disabled={busy}
            onClick={() => void connect()}
          >
            {busy ? <LoaderCircle className="animate-spin" aria-hidden /> : <QrCode />}
            Tampilkan QR
          </Button>
          <Risk />
        </div>
      )}

      {state === "UNREACHABLE" && (
        <p className="text-sm text-muted-foreground">
          Gateway WhatsApp di server tidak menjawab. Pesan menunggu di antrean paling lama 12 jam.
          Minta pengelola server menyalakannya lagi.
        </p>
      )}

      <ResponsiveDialog
        open={replacing}
        onOpenChange={(open) => !busy && setReplacing(open)}
        title="Ganti nomor pengirim?"
        description="Nomor yang sekarang keluar dari aplikasi ini, lalu QR untuk nomor baru muncul."
      >
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Selama nomor baru belum di-scan, pesan menunggu di antrean. Chat di HP nomor lama tidak
            berubah.
          </p>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" disabled={busy} onClick={() => setReplacing(false)}>
              Kembali
            </Button>
            <Button disabled={busy} onClick={() => void replace()}>
              {busy && <LoaderCircle className="animate-spin" aria-hidden />}
              Ganti Nomor
            </Button>
          </div>
        </div>
      </ResponsiveDialog>
    </section>
  );
}

function Risk() {
  return (
    <p className="flex items-start gap-2 rounded-lg border border-warning/30 bg-tone-amber-soft px-3 py-2.5 text-sm text-warning">
      <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>
        Ini bukan jalur resmi WhatsApp, jadi nomor yang dipakai bisa dibatasi atau diblokir
        sewaktu-waktu.
      </span>
    </p>
  );
}

/** QR berganti sekitar tiap 20 detik, jadi gambarnya diambil ulang terus selama menunggu. */
function ScanQr({ ready }: { ready: boolean }) {
  const [image, setImage] = useState<string | null>(null);

  useEffect(() => {
    if (!ready) return;
    const controller = new AbortController();
    const load = () =>
      loadQr(controller.signal).then(
        (next) => next && setImage(next),
        () => {
          // Dicoba lagi pada putaran berikutnya; status gateway ditampilkan di kartu.
        },
      );
    void load();
    const timer = window.setInterval(() => void load(), 4_000);
    return () => {
      controller.abort();
      window.clearInterval(timer);
    };
  }, [ready]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-start">
        {ready && image ? (
          <img
            src={image}
            alt="QR untuk menghubungkan WhatsApp"
            className="size-56 shrink-0 rounded-lg border bg-white p-2"
          />
        ) : (
          <div role="status" aria-label="Menyiapkan QR">
            <Skeleton className="size-56 shrink-0 rounded-lg" />
          </div>
        )}
        <ol className="list-decimal space-y-2 self-stretch pl-5 text-sm marker:font-semibold marker:text-primary">
          <li>Buka WhatsApp di HP dengan nomor yang akan dipakai.</li>
          <li>Ketuk menu titik tiga atau Setelan, lalu Perangkat tertaut.</li>
          <li>Ketuk Tautkan perangkat, lalu arahkan kamera ke QR ini.</li>
        </ol>
      </div>
      <Risk />
    </div>
  );
}

function TestForm({ onSent }: { onSent: () => void }) {
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string>();
  const [sending, setSending] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!phone.trim()) return setError("Isi nomor tujuan.");
    setSending(true);
    try {
      await sendTestMessage(phone);
      toast.success("Pesan uji masuk antrean", { description: "Hasilnya muncul di Riwayat." });
      setPhone("");
      onSent();
    } catch (caught) {
      setError(errorMessage(caught, "Pesan uji gagal dikirim."));
    } finally {
      setSending(false);
    }
  }

  return (
    <form onSubmit={(event) => void submit(event)} noValidate className="space-y-2">
      <Label htmlFor="wa-test">Kirim pesan uji</Label>
      <div className="flex gap-2">
        <PhoneInput
          id="wa-test"
          placeholder="0812-3456-7890"
          autoComplete="off"
          className="min-w-0 flex-1"
          value={phone}
          onValueChange={(next) => {
            setPhone(next);
            setError(undefined);
          }}
          aria-invalid={!!error || undefined}
          aria-describedby={error ? "wa-test-error" : undefined}
        />
        <Button type="submit" variant="outline" disabled={sending}>
          {sending ? <LoaderCircle className="animate-spin" aria-hidden /> : <Send />}
          Kirim
        </Button>
      </div>
      <FieldError id="wa-test-error" message={error} />
    </form>
  );
}
