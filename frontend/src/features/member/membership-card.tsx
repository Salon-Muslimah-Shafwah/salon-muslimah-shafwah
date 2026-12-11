import { useState } from "react";
import {
  BadgeCheck,
  CalendarClock,
  CircleAlert,
  LoaderCircle,
  RefreshCw,
  Ticket,
  UserRound,
} from "lucide-react";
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
import { birthdayVoucherStatus, endMembership } from "./api";
import { todayJakarta } from "./birthday";
import { MembershipDialog } from "./membership-dialog";
import {
  birthdayVoucherSummary,
  membershipNote,
  membershipStatus,
  type VoucherTone,
} from "./membership";

const TONE: Record<VoucherTone, string> = {
  active: "bg-brand-pink-soft",
  ready: "bg-tone-amber-soft",
  waiting: "bg-muted",
  off: "bg-muted text-muted-foreground",
};

/**
 * Kartu Keanggotaan di detail pelanggan: status dan masa berlaku member, voucher ulang tahun,
 * dan tombol Jadikan Member / Perpanjang / Akhiri keanggotaan.
 */
export function MembershipCard({
  customer,
  onChanged,
}: {
  customer: Customer;
  onChanged: () => void;
}) {
  const today = todayJakarta();
  const status = membershipStatus(customer, today);
  const member = status.state !== "none";
  const current = status.state === "active" || status.state === "expiring";
  const general = isGeneralCustomer(customer);
  const { state, retry } = useRequest(
    `keanggotaan-${customer.id}-${customer.memberSince}-${customer.memberUntil}-${customer.birthDate}`,
    (signal) => birthdayVoucherStatus(customer.id, signal),
  );
  const [dialog, setDialog] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [busy, setBusy] = useState(false);
  const note = membershipNote(customer, status);

  async function end() {
    setBusy(true);
    try {
      await endMembership(customer.id);
      toast.success("Keanggotaan diakhiri");
      setConfirmEnd(false);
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
          <IconBadge
            icon={!member ? UserRound : status.state === "active" ? BadgeCheck : CalendarClock}
            tone={
              !member
                ? "blue"
                : status.state === "active"
                  ? "green"
                  : status.state === "expiring"
                    ? "amber"
                    : "violet"
            }
          />
          <div className="min-w-0 leading-tight">
            <p className="font-semibold">
              {status.state === "expired"
                ? "Member berakhir"
                : member
                  ? "Member"
                  : general
                    ? "Pelanggan Umum"
                    : "Pelanggan biasa"}
            </p>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {member
                ? `Sejak ${formatDate(customer.memberSince!)}`
                : "Transaksi tetap tercatat, tanpa voucher ulang tahun."}
            </p>
          </div>
        </div>
        {note && (
          <p
            className={cn(
              "flex items-start gap-2 rounded-lg px-3 py-2.5 text-sm",
              status.state === "expiring"
                ? "bg-tone-amber-soft text-warning"
                : status.state === "expired"
                  ? "bg-muted"
                  : "border",
            )}
          >
            <CalendarClock className="mt-0.5 size-4 shrink-0" aria-hidden />
            {note}
          </p>
        )}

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

        {!general && (
          <div className="space-y-2.5">
            <Button
              className="w-full"
              variant={status.state === "active" ? "outline" : "default"}
              onClick={() => setDialog(true)}
            >
              {member ? <RefreshCw /> : <BadgeCheck />}
              {member ? "Perpanjang" : "Jadikan Member"}
            </Button>
            {current && (
              <button
                type="button"
                className="text-sm font-medium text-muted-foreground underline-offset-4 hover:text-danger hover:underline"
                onClick={() => setConfirmEnd(true)}
              >
                Akhiri keanggotaan
              </button>
            )}
          </div>
        )}
      </div>

      <MembershipDialog
        customer={customer}
        open={dialog}
        onOpenChange={setDialog}
        onSaved={onChanged}
      />
      <ResponsiveDialog
        open={confirmEnd}
        onOpenChange={(next) => !next && !busy && setConfirmEnd(false)}
        title="Akhiri keanggotaan?"
        description={`${customer.name} kembali jadi pelanggan biasa mulai sekarang.`}
        className="sm:max-w-[440px]"
      >
        <div className="space-y-4">
          <p className="text-sm">
            Pakai ini untuk koreksi salah input. Member yang masa berlakunya habis berakhir sendiri,
            tidak perlu diakhiri. Voucher yang sudah terbit tetap bisa dipakai sampai masa
            berlakunya habis, dan riwayat transaksi tidak berubah.
          </p>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" disabled={busy} onClick={() => setConfirmEnd(false)}>
              Batal
            </Button>
            <Button variant="destructive" disabled={busy} onClick={() => void end()}>
              {busy && <LoaderCircle className="animate-spin" aria-hidden />}
              Akhiri keanggotaan
            </Button>
          </div>
        </div>
      </ResponsiveDialog>
    </section>
  );
}
