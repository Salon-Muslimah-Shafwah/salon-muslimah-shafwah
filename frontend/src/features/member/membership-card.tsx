import { useState } from "react";
import { BadgeCheck, CircleAlert, LoaderCircle, Ticket, UserRound } from "lucide-react";
import { toast } from "sonner";
import { ResponsiveDialog } from "@/components/responsive-dialog";
import { IconBadge } from "@/components/stat-card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { isGeneralCustomer } from "@/features/kasir/api";
import { useRequest } from "@/hooks/use-request";
import { errorMessage } from "@/lib/errors";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Customer } from "@/types/api";
import { birthdayVoucherStatus, endMembership, startMembership } from "./api";
import { announceGrantedVoucher } from "./member-form";
import { birthdayVoucherSummary, isMember, type VoucherTone } from "./membership";

const TONE: Record<VoucherTone, string> = {
  active: "bg-brand-pink-soft",
  ready: "bg-tone-amber-soft",
  waiting: "bg-muted",
  off: "bg-muted text-muted-foreground",
};

/**
 * Kartu Keanggotaan di detail pelanggan: status member, voucher ulang tahun,
 * dan tombol Jadikan Member / Akhiri keanggotaan.
 */
export function MembershipCard({
  customer,
  onChanged,
}: {
  customer: Customer;
  onChanged: () => void;
}) {
  const member = isMember(customer);
  const general = isGeneralCustomer(customer);
  const { state, retry } = useRequest(
    `keanggotaan-${customer.id}-${customer.memberSince}-${customer.birthDate}`,
    (signal) => birthdayVoucherStatus(customer.id, signal),
  );
  const [confirm, setConfirm] = useState<"start" | "end" | null>(null);
  const [busy, setBusy] = useState(false);

  async function run() {
    setBusy(true);
    try {
      if (confirm === "start") {
        const saved = await startMembership(customer.id);
        toast.success(`${customer.name} sekarang member`);
        announceGrantedVoucher(saved);
      } else {
        await endMembership(customer.id);
        toast.success("Keanggotaan diakhiri");
      }
      setConfirm(null);
      onChanged();
    } catch (caught) {
      toast.error(errorMessage(caught, "Keanggotaan gagal diubah."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="membership-title" className="rounded-xl border bg-card shadow-card">
      <h3 id="membership-title" className="border-b px-5 py-3.5 text-base font-semibold">
        Keanggotaan
      </h3>
      <div className="space-y-4 p-5">
        <div className="flex items-center gap-3">
          <IconBadge icon={member ? BadgeCheck : UserRound} tone={member ? "green" : "blue"} />
          <div className="min-w-0 leading-tight">
            <p className="font-semibold">
              {member ? "Member" : general ? "Pelanggan Umum" : "Pelanggan biasa"}
            </p>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {member
                ? `Sejak ${formatDate(customer.memberSince!)}`
                : "Transaksi tetap tercatat, tanpa voucher ulang tahun."}
            </p>
          </div>
        </div>

        {!general && state.status === "loading" && <Skeleton className="h-16 rounded-lg" />}
        {!general && state.status === "error" && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <CircleAlert className="size-4 shrink-0 text-danger" aria-hidden />
            Status voucher gagal dimuat.
            <button
              type="button"
              className="font-medium text-primary underline-offset-4 hover:underline"
              onClick={retry}
            >
              Coba lagi
            </button>
          </p>
        )}
        {!general &&
          state.status === "success" &&
          (() => {
            const summary = birthdayVoucherSummary(state.data);
            return (
              <div
                className={cn(
                  "flex items-start gap-2.5 rounded-lg px-3 py-2.5",
                  TONE[summary.tone],
                )}
              >
                <Ticket
                  className={cn(
                    "mt-0.5 size-4 shrink-0",
                    summary.tone === "active" ? "text-brand-pink" : "text-muted-foreground",
                  )}
                  aria-hidden
                />
                <p className="text-sm leading-snug">
                  <span className="block font-medium">{summary.title}</span>
                  {summary.detail && (
                    <span className="block text-muted-foreground">{summary.detail}</span>
                  )}
                </p>
              </div>
            );
          })()}

        {!general &&
          (member ? (
            <button
              type="button"
              className="text-sm font-medium text-muted-foreground underline-offset-4 hover:text-danger hover:underline"
              onClick={() => setConfirm("end")}
            >
              Akhiri keanggotaan
            </button>
          ) : (
            <Button className="w-full" onClick={() => setConfirm("start")}>
              <BadgeCheck />
              Jadikan Member
            </Button>
          ))}
      </div>

      <ResponsiveDialog
        open={confirm !== null}
        onOpenChange={(next) => !next && !busy && setConfirm(null)}
        title={confirm === "end" ? "Akhiri keanggotaan?" : "Jadikan member?"}
        description={
          confirm === "end"
            ? `${customer.name} kembali jadi pelanggan biasa.`
            : `${customer.name} jadi member mulai hari ini.`
        }
        className="sm:max-w-[440px]"
      >
        <div className="space-y-4">
          {confirm === "start" ? (
            <ul className="list-disc space-y-1.5 pl-5 text-sm">
              <li>Dapat voucher ulang tahun sekali setahun, berlaku 30 hari sejak hari ultah.</li>
              <li>Kalau ulang tahunnya tahun ini sudah lewat, voucher langsung aktif hari ini.</li>
              {!customer.birthDate && (
                <li className="text-warning">
                  Tanggal lahir belum diisi: voucher baru diberikan setahun lagi. Isi dulu lewat
                  Edit Data supaya dapat tepat di hari ultah.
                </li>
              )}
            </ul>
          ) : (
            <p className="text-sm">
              Voucher yang sudah terbit tetap bisa dipakai sampai masa berlakunya habis. Riwayat
              transaksi tidak berubah.
            </p>
          )}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" disabled={busy} onClick={() => setConfirm(null)}>
              Batal
            </Button>
            <Button
              variant={confirm === "end" ? "destructive" : "default"}
              disabled={busy}
              onClick={() => void run()}
            >
              {busy && <LoaderCircle className="animate-spin" aria-hidden />}
              {confirm === "end" ? "Akhiri keanggotaan" : "Jadikan Member"}
            </Button>
          </div>
        </div>
      </ResponsiveDialog>
    </section>
  );
}
