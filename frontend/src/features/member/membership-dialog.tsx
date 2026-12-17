import { useState } from "react";
import { CalendarRange, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { ResponsiveDialog } from "@/components/responsive-dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useRequest } from "@/hooks/use-request";
import { errorMessage } from "@/lib/errors";
import { formatDate } from "@/lib/format";
import type { Customer } from "@/types/api";
import { membershipSettings, renewMembership, startMembership } from "./api";
import { todayJakarta } from "./birthday";
import { announceGrantedVoucher } from "./member-form";
import { membershipStatus, nextPeriod } from "./membership";

/**
 * Konfirmasi Jadikan Member / Perpanjang. Masih berlaku → disambung dari tanggal berakhir;
 * belum/sudah berakhir → mulai hari ini. Dipakai di detail pelanggan dan Kasir.
 */
export function MembershipDialog({
  customer,
  open,
  onOpenChange,
  onSaved,
}: {
  customer: Customer;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: (customer: Customer) => void;
}) {
  const today = todayJakarta();
  const status = membershipStatus(customer, today);
  const extend = status.state === "active" || status.state === "expiring";
  const fresh = status.state === "none";
  const settings = useRequest(`membership-settings-${open}`, (signal) =>
    open ? membershipSettings(signal) : Promise.resolve(null),
  );
  const months = settings.state.status === "success" ? settings.state.data?.periodMonths : null;
  const period = months ? nextPeriod(customer, today, months) : null;
  const [busy, setBusy] = useState(false);
  const firstName = customer.name.split(/\s+/)[0];

  async function save() {
    setBusy(true);
    try {
      const started = extend ? null : await startMembership(customer.id);
      const saved = started ?? (await renewMembership(customer.id, customer.memberUntil!));
      const until = saved.memberUntil ? formatDate(saved.memberUntil) : "—";
      toast.success(
        fresh ? `${firstName} sekarang member s/d ${until}` : `Member diperpanjang s/d ${until}`,
      );
      if (started) announceGrantedVoucher(started);
      onSaved(saved);
      onOpenChange(false);
    } catch (caught) {
      toast.error(errorMessage(caught, "Keanggotaan gagal disimpan."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(next) => !busy && onOpenChange(next)}
      title={fresh ? "Jadikan member?" : "Perpanjang member?"}
      description={
        fresh
          ? `${customer.name} jadi member mulai hari ini.`
          : extend
            ? `Masa baru disambung dari tanggal berakhir, jadi tidak ada hari yang hilang.`
            : `Keanggotaan ${customer.name} sudah berakhir ${formatDate(customer.memberUntil!)}, jadi masa baru mulai hari ini.`
      }
      className="sm:max-w-[440px]"
    >
      <div className="space-y-4">
        <div className="flex items-center gap-3 rounded-lg bg-accent px-3.5 py-3">
          <CalendarRange className="size-5 shrink-0 text-primary" aria-hidden />
          {settings.state.status === "loading" ? (
            <Skeleton className="h-10 flex-1" />
          ) : settings.state.status === "error" ? (
            <p className="text-sm text-danger">
              Aturan member gagal dimuat.{" "}
              <Button
                type="button"
                variant="link"
                className="h-auto p-0 text-current underline md:h-auto"
                onClick={settings.retry}
              >
                Coba lagi
              </Button>
            </p>
          ) : (
            period && (
              <p className="text-sm leading-snug">
                <span className="block text-muted-foreground">
                  Masa member {months} bulan{extend ? " berikutnya" : ""}
                </span>
                <span className="font-semibold tabular">
                  {formatDate(period.start)} – {formatDate(period.end)}
                </span>
              </p>
            )
          )}
        </div>
        <ul className="list-disc space-y-1.5 pl-5 text-sm">
          {fresh ? (
            <>
              <li>Dapat voucher ulang tahun sekali setahun, berlaku 30 hari sejak hari ultah.</li>
              <li>Kalau ulang tahunnya tahun ini sudah lewat, voucher langsung aktif hari ini.</li>
              {!customer.birthDate && (
                <li className="text-warning">
                  Tanggal lahir belum diisi: voucher baru diberikan setahun lagi. Isi dulu lewat
                  Edit Data supaya dapat tepat di hari ultah.
                </li>
              )}
            </>
          ) : (
            <li>Benefit member, termasuk voucher ulang tahun, berlaku sampai tanggal di atas.</li>
          )}
          <li className="text-muted-foreground">
            Peringatan muncul 14 hari sebelum berakhir. Biaya member belum dicatat di aplikasi.
          </li>
        </ul>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="outline" disabled={busy} onClick={() => onOpenChange(false)}>
            Batal
          </Button>
          <Button disabled={busy || !period} onClick={() => void save()}>
            {busy && <LoaderCircle className="animate-spin" aria-hidden />}
            {fresh ? "Jadikan Member" : "Perpanjang"}
          </Button>
        </div>
      </div>
    </ResponsiveDialog>
  );
}
